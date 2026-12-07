import { Activity, type ActivityDocument, tenantScoped, toObjectId, User } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type { ActivityRecord, ListActivityLogQuery, NewActivity } from './activity-log.schema.js';

const toRecord = (doc: ActivityDocument): ActivityRecord => ({
  id: doc._id.toString(),
  userId: doc.User.toString(),
  userName: doc.userName,
  module: doc.module,
  resource: doc.resource,
  action: doc.action,
  recordId: doc.recordId,
  label: doc.label,
  createdAt: doc.createdAt,
});

export const record = async ({ tenantId, userId, ...data }: NewActivity): Promise<void> =>
  withDbTiming('activity-log.record', async () => {
    const user = await User.findOne(tenantScoped({ Tenant: tenantId, _id: userId }))
      .select('name')
      .lean();
    if (!user) return;
    await Activity.create({ ...data, Tenant: tenantId, User: userId, userName: user.name });
  });

// Period in calendar days in the display time zone: bounds as instants (AD-036/AD-103).
export const listActivities = async (
  tenantId: string,
  query: ListActivityLogQuery,
  period: { from?: Date; to?: Date },
): Promise<{ items: ActivityRecord[]; total: number }> =>
  withDbTiming('activity-log.listActivities', async () => {
    const filter = tenantScoped({
      Tenant: tenantId,
      ...(query.userId ? { User: { $in: query.userId.map(toObjectId) } } : {}),
      ...(query.module ? { module: { $in: query.module } } : {}),
      ...(query.action ? { action: { $in: query.action } } : {}),
      ...(period.from || period.to
        ? { createdAt: { ...(period.from ? { $gte: period.from } : {}), ...(period.to ? { $lt: period.to } : {}) } }
        : {}),
    });
    const [docs, total] = await Promise.all([
      Activity.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      Activity.countDocuments(filter),
    ]);
    return { items: docs.map(toRecord), total };
  });

// The office's latest data exports (replaces `Tenant.dataExports`, AD-134).
export const latestExports = async (tenantId: string, limit: number): Promise<ActivityRecord[]> =>
  withDbTiming('activity-log.latestExports', async () => {
    const docs = await Activity.find(tenantScoped({ Tenant: tenantId, action: 'export' as const }))
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.map(toRecord);
  });

// The whole log of the office, newest first, for the data export (DOC-04).
export const listForExport = async (tenantId: string): Promise<ActivityRecord[]> =>
  withDbTiming('activity-log.listForExport', async () => {
    const docs = await Activity.find(tenantScoped({ Tenant: tenantId }))
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    return docs.map(toRecord);
  });
