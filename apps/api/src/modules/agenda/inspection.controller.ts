import { respObj } from '@fielddesk/contracts';
import type { Request, Response } from 'express';
import type { FileStorage } from '../../providers/file-storage.js';
import type { InspectionPeriodQuery } from './inspection.schema.js';
import * as inspectionService from './inspection.service.js';
import { InspectionConflictError } from './inspection.service.js';

const tenantOf = (req: Request): string => req.tenantUser.tenant as string;
const appointmentId = (req: Request): string => req.params.appointmentId as string;
const mediaId = (req: Request): string => req.params.mediaId as string;

export const listPeriod = async (req: Request, res: Response): Promise<void> => {
  const query = req.query as unknown as InspectionPeriodQuery;
  res.json(respObj({ data: await inspectionService.listPeriod(tenantOf(req), query) }));
};

export const listByCase = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await inspectionService.listByCase(tenantOf(req), req.params.caseId as string) }));
};

export const getInspection = async (req: Request, res: Response): Promise<void> => {
  res.json(respObj({ data: await inspectionService.getInspection(tenantOf(req), appointmentId(req)) }));
};

// Offline conflict (AD-128): 409 with the server version for the device to compare — the
// only error a controller answers itself (AD-284).
export const saveInspection = async (req: Request, res: Response): Promise<void> => {
  try {
    res.json(respObj({ data: await inspectionService.saveInspection(tenantOf(req), appointmentId(req), req.body) }));
  } catch (e) {
    if (!(e instanceof InspectionConflictError)) throw e;
    res.status(409).json({ ...respObj({ data: e.current, message: e.message }), success: false });
  }
};

export const startMedia =
  (storage: FileStorage | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const data = await inspectionService.startMedia(storage, tenantOf(req), appointmentId(req), mediaId(req), req.body);
    res.json(respObj({ data }));
  };

export const confirmMedia =
  (storage: FileStorage | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const data = await inspectionService.confirmMedia(
      storage,
      tenantOf(req),
      appointmentId(req),
      mediaId(req),
      req.body,
    );
    res.json(respObj({ data }));
  };

export const updateCaption = async (req: Request, res: Response): Promise<void> => {
  const data = await inspectionService.updateCaption(tenantOf(req), appointmentId(req), mediaId(req), req.body.caption);
  res.json(respObj({ data }));
};

export const removeMedia =
  (storage: FileStorage | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    await inspectionService.removeMedia(storage, tenantOf(req), appointmentId(req), mediaId(req));
    res.json(respObj({}));
  };

// Redirect to the signed link (AD-334): `<img>`/`<audio>` keep the API address. The redirect is cached for less
// than the link lives (15 min).
export const getMedia =
  (storage: FileStorage | undefined) =>
  async (req: Request, res: Response): Promise<void> => {
    const url = await inspectionService.mediaLink(storage, tenantOf(req), appointmentId(req), mediaId(req));
    res.set('Cache-Control', 'private, max-age=600').redirect(302, url);
  };
