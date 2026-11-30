import type { ProspectAreaDocument } from '@ethica/db';
import { DjenPublication, ProspectArea, ProspectProcess, tenantScoped } from '@ethica/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type { PendingOrgan, ProspectAreaData, ProspectAreaDoc } from './prospecting.schema.js';

const PENDING_ORGANS_MAX = 50;

const toDoc = (doc: ProspectAreaDocument): ProspectAreaDoc => ({
  id: doc._id.toString(),
  ibgeCode: doc.ibgeCode,
  state: doc.state,
  city: doc.city,
  location: { lat: doc.location.lat, lng: doc.location.lng },
  radiusKm: doc.radiusKm,
  specialties: doc.specialties,
});

const ownedBy = (tenantId: string, userId: string, extra: object = {}) =>
  tenantScoped({ Tenant: tenantId, User: userId, ...extra });

export const listAreas = async (tenantId: string, userId: string): Promise<ProspectAreaDoc[]> =>
  withDbTiming('prospecting.listAreas', async () =>
    (await ProspectArea.find(ownedBy(tenantId, userId)).sort({ createdAt: 1 }).lean()).map(toDoc),
  );

export const createArea = async (tenantId: string, userId: string, data: ProspectAreaData): Promise<ProspectAreaDoc> =>
  withDbTiming('prospecting.createArea', async () =>
    toDoc((await ProspectArea.create({ ...data, Tenant: tenantId, User: userId })).toObject()),
  );

export const updateArea = async (
  tenantId: string,
  userId: string,
  id: string,
  data: ProspectAreaData,
): Promise<ProspectAreaDoc | null> =>
  withDbTiming('prospecting.updateArea', async () => {
    const doc = await ProspectArea.findOneAndUpdate(
      ownedBy(tenantId, userId, { _id: id }),
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    return doc ? toDoc(doc) : null;
  });

export const deleteArea = async (tenantId: string, userId: string, id: string): Promise<boolean> =>
  withDbTiming('prospecting.deleteArea', async () => {
    const { deletedCount } = await ProspectArea.deleteOne(ownedBy(tenantId, userId, { _id: id }));
    return deletedCount > 0;
  });

// Organs of the courts whose publications have no division yet, each once.
export const pendingOrgans = async (courts: string[]): Promise<PendingOrgan[]> =>
  withDbTiming('prospecting.pendingOrgans', async () => {
    if (!courts.length) return [];
    const rows = await DjenPublication.aggregate<{ _id: { court: string; orgId: number }; orgName: string }>([
      { $match: { court: { $in: courts }, CourtDivision: { $exists: false } } },
      { $group: { _id: { court: '$court', orgId: '$orgId' }, orgName: { $first: '$orgName' } } },
      { $sort: { '_id.court': 1, orgName: 1 } },
      { $limit: PENDING_ORGANS_MAX },
    ]);
    return rows.map(({ _id, orgName }) => ({ court: _id.court, orgId: _id.orgId, orgName }));
  });

export const organName = async (court: string, orgId: number): Promise<string | null> =>
  withDbTiming('prospecting.organName', async () => {
    const doc = await DjenPublication.findOne({ court, orgId }).select('orgName').lean();
    return doc?.orgName ?? null;
  });

// The publications and processes of the organ that had no division get it.
export const setOrganDivision = async (court: string, orgId: number, divisionId: string): Promise<void> =>
  withDbTiming('prospecting.setOrganDivision', async () => {
    const filter = { court, orgId, CourtDivision: { $exists: false } };
    await Promise.all([
      DjenPublication.updateMany(filter, { $set: { CourtDivision: divisionId } }),
      ProspectProcess.updateMany(filter, { $set: { CourtDivision: divisionId } }),
    ]);
  });
