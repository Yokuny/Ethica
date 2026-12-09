import { TENANT_STORAGE_QUOTA_BYTES } from '@fielddesk/contracts';
import { PendingUpload, Tenant, tenantScoped } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type { TenantLogo, UpdateOffice } from './office.schema.js';

export const findOffice = async (tenantId: string) =>
  withDbTiming('office.findOffice', async () =>
    Tenant.findById(tenantId)
      .select('name header footer headerStyle footerStyle city logo storageBytes scheduleNotice revenueGoals')
      .lean(),
  );

// Empty text clears the header/footer: the documents go back to the default.
export const updateTexts = async (tenantId: string, data: UpdateOffice): Promise<void> =>
  withDbTiming('office.updateTexts', async () => {
    const entries = Object.entries(data);
    const $set = Object.fromEntries(entries.filter(([, value]) => value));
    const $unset = Object.fromEntries(entries.filter(([, value]) => !value).map(([key]) => [key, 1]));
    await Tenant.updateOne(
      { _id: tenantId },
      { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) },
    );
  });

export const updateName = async (tenantId: string, name: string): Promise<void> =>
  withDbTiming('office.updateName', async () => {
    await Tenant.updateOne({ _id: tenantId }, { $set: { name } });
  });

// Swaps the logo reserving the size difference in the quota (AD-120). The condition on the current
// logo prevents two simultaneous swaps from counting wrong. `false`: the quota does not fit it.
export const replaceLogo = async (tenantId: string, logo: TenantLogo, current?: TenantLogo): Promise<boolean> =>
  withDbTiming('office.replaceLogo', async () => {
    const delta = logo.bytes - (current?.bytes ?? 0);
    const result = await Tenant.updateOne(
      {
        _id: tenantId,
        storageBytes: { $lte: TENANT_STORAGE_QUOTA_BYTES - delta },
        ...(current ? { 'logo.key': current.key } : { logo: { $exists: false } }),
      },
      { $set: { logo: { ...logo, updatedAt: new Date() } }, $inc: { storageBytes: delta } },
    );
    return result.modifiedCount === 1;
  });

export const removeLogo = async (tenantId: string, current: TenantLogo): Promise<void> =>
  withDbTiming('office.removeLogo', async () => {
    await Tenant.updateOne(
      { _id: tenantId, 'logo.key': current.key },
      { $unset: { logo: 1 }, $inc: { storageBytes: -current.bytes } },
    );
  });

// A new file from another module (inspection media, AD-129) reserves the quota space in the same
// update that checks the limit. `false`: the quota does not fit it.
export const reserveBytes = async (tenantId: string, bytes: number): Promise<boolean> =>
  withDbTiming('office.reserveBytes', async () => {
    const result = await Tenant.updateOne(
      { _id: tenantId, storageBytes: { $lte: TENANT_STORAGE_QUOTA_BYTES - bytes } },
      { $inc: { storageBytes: bytes } },
    );
    return result.modifiedCount === 1;
  });

export const returnBytes = async (tenantId: string, bytes: number): Promise<void> =>
  withDbTiming('office.returnBytes', async () => {
    await Tenant.updateOne({ _id: tenantId }, { $inc: { storageBytes: -bytes } });
  });

// Direct upload not confirmed yet (AD-334): one per key. `false` = another request already created it.
export const createPendingUpload = async (
  tenantId: string,
  upload: { key: string; mime: string; bytes: number; expiresAt: Date },
): Promise<boolean> =>
  withDbTiming('office.createPendingUpload', async () => {
    const result = await PendingUpload.updateOne(
      { key: upload.key },
      { $setOnInsert: { Tenant: tenantId, ...upload } },
      { upsert: true },
    );
    return result.upsertedCount === 1;
  });

export const findPendingUpload = async (tenantId: string, key: string) =>
  withDbTiming('office.findPendingUpload', async () =>
    PendingUpload.findOne(tenantScoped({ Tenant: tenantId, key })).lean(),
  );

export const extendPendingUpload = async (tenantId: string, key: string, expiresAt: Date): Promise<void> =>
  withDbTiming('office.extendPendingUpload', async () => {
    await PendingUpload.updateOne(tenantScoped({ Tenant: tenantId, key }), { $set: { expiresAt } });
  });

// Taking deletes it: only whoever took it settles the file and the quota, even with two requests at once.
export const takePendingUpload = async (tenantId: string, key: string) =>
  withDbTiming('office.takePendingUpload', async () =>
    PendingUpload.findOneAndDelete(tenantScoped({ Tenant: tenantId, key })).lean(),
  );

export const expiredPendingUploads = async (tenantId: string, now: Date) =>
  withDbTiming('office.expiredPendingUploads', async () =>
    PendingUpload.find(tenantScoped({ Tenant: tenantId, expiresAt: { $lt: now } }))
      .select('key')
      .lean(),
  );

export const setScheduleNotice = async (tenantId: string, notice: { subject: string; body: string }) =>
  withDbTiming('office.setScheduleNotice', async () => {
    await Tenant.updateOne({ _id: tenantId }, { $set: { scheduleNotice: notice } });
  });

// Revenue goal of a year (MRA-01, AD-258, AD-259): replaces that year's entry in one update; 0 removes it.
export const setRevenueGoal = async (tenantId: string, year: number, amountCents: number): Promise<void> =>
  withDbTiming('office.setRevenueGoal', async () => {
    const others = { $filter: { input: { $ifNull: ['$revenueGoals', []] }, cond: { $ne: ['$$this.year', year] } } };
    await Tenant.updateOne(
      { _id: tenantId },
      [
        {
          $set: {
            revenueGoals: amountCents ? { $concatArrays: [others, [{ $literal: { year, amountCents } }]] } : others,
          },
        },
      ],
      { updatePipeline: true },
    );
  });
