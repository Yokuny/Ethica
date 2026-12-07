import type { LeadDocument, ProspectAreaDocument } from '@fielddesk/db';
import { DjenPublication, Lead, ProspectArea, ProspectProcess, tenantScoped, toObjectId } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type {
  AssistanceDoc,
  AssistanceFilter,
  ExpertDoc,
  ExpertFilter,
  LeadChanges,
  LeadDoc,
  NamedExpertsDoc,
  PendingOrgan,
  ProcessPublication,
  ProspectAreaData,
  ProspectAreaDoc,
  ProspectProcessDoc,
} from './prospecting.schema.js';

const PENDING_ORGANS_MAX = 50;

const toDoc = (doc: ProspectAreaDocument): ProspectAreaDoc => {
  const base = { id: doc._id.toString(), state: doc.state, specialties: doc.specialties };
  if (doc.kind === 'state') return { ...base, kind: 'state' };
  if (doc.kind === 'cities') return { ...base, kind: 'cities', ibgeCodes: doc.ibgeCodes ?? [] };
  return {
    ...base,
    kind: 'radius',
    ibgeCode: doc.ibgeCode as number,
    city: doc.city as string,
    location: { lat: doc.location?.lat as number, lng: doc.location?.lng as number },
    radiusKm: doc.radiusKm as number,
  };
};

// Fields of one kind only: changing the kind removes those of the old one.
const KIND_FIELDS = ['ibgeCode', 'city', 'location', 'radiusKm', 'ibgeCodes'];

const ownedBy = (tenantId: string, userId: string, extra: object = {}) =>
  tenantScoped({ Tenant: tenantId, User: userId, ...extra });

export const listAreas = async (tenantId: string, userId: string): Promise<ProspectAreaDoc[]> =>
  withDbTiming('prospecting.listAreas', async () =>
    (await ProspectArea.find(ownedBy(tenantId, userId)).sort({ createdAt: 1 }).lean()).map(toDoc),
  );

// The areas of the office's people given (the active ones).
export const listOfficeAreas = async (tenantId: string, userIds: string[]): Promise<ProspectAreaDoc[]> =>
  withDbTiming('prospecting.listOfficeAreas', async () =>
    (await ProspectArea.find(tenantScoped({ Tenant: tenantId, User: { $in: userIds } })).lean()).map(toDoc),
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
      {
        $set: data,
        $unset: Object.fromEntries(KIND_FIELDS.filter((field) => !(field in data)).map((field) => [field, 1])),
      },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    return doc ? toDoc(doc) : null;
  });

export const deleteArea = async (tenantId: string, userId: string, id: string): Promise<boolean> =>
  withDbTiming('prospecting.deleteArea', async () => {
    const { deletedCount } = await ProspectArea.deleteOne(ownedBy(tenantId, userId, { _id: id }));
    return deletedCount > 0;
  });

// Organs of the courts whose publications have no division yet, each once (a publication without organ, `orgId` 0,
// has nothing to place).
export const pendingOrgans = async (courts: string[]): Promise<PendingOrgan[]> =>
  withDbTiming('prospecting.pendingOrgans', async () => {
    if (!courts.length) return [];
    const rows = await DjenPublication.aggregate<{ _id: { court: string; orgId: number }; orgName: string }>([
      { $match: { court: { $in: courts }, orgId: { $gt: 0 }, CourtDivision: { $exists: false } } },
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

const specialtyMatch = ({ specialties, hideUnconfirmed }: AssistanceFilter): object => {
  const confirmed = specialties ? { specialties: { $in: specialties } } : { 'specialties.0': { $exists: true } };
  if (hideUnconfirmed) return confirmed;
  return specialties ? { $or: [confirmed, { specialties: { $size: 0 } }] } : {};
};

// Without a status filter, a discarded lead leaves the list; a process without a lead is a new one.
const statusMatch = ({ status }: AssistanceFilter): object => {
  if (!status) return { 'lead.status': { $ne: 'discarded' } };
  if (status === 'new') return { $or: [{ lead: { $exists: false } }, { 'lead.status': 'new' }] };
  return { 'lead.status': status };
};

// The processes of the divisions that name one of the keys as expert, with the experts read.
export const namedExperts = async (divisionIds: string[], keys: string[]): Promise<NamedExpertsDoc[]> =>
  withDbTiming('prospecting.namedExperts', async () => {
    if (!keys.length) return [];
    const docs = await ProspectProcess.find({
      CourtDivision: { $in: divisionIds.map(toObjectId) },
      'experts.keys': { $in: keys },
    })
      .select('processNumber experts')
      .lean();
    return docs.map(({ processNumber, experts }) => ({
      processNumber,
      experts: experts.map(({ keys: names, registration }) => ({
        keys: names,
        ...(registration ? { registration } : {}),
      })),
    }));
  });

// Processes in the divisions with a stage still open, the office's lead joined; follow-ups due first, then the
// earliest deadline. The specialty filter reads the lead's specialty when the office set one.
export const listAssistance = async (
  tenantId: string,
  filter: AssistanceFilter,
): Promise<{ items: AssistanceDoc[]; total: number }> =>
  withDbTiming('prospecting.listAssistance', async () => {
    const { today } = filter;
    const isOpen = { $and: [{ $gte: ['$$this.closesOn', today] }, { $ne: ['$$this.cancelled', true] }] };
    const [result] = await ProspectProcess.aggregate<{ items: AssistanceDoc[]; total: { n: number }[] }>([
      {
        $match: {
          CourtDivision: { $in: filter.divisionIds.map(toObjectId) },
          stages: { $elemMatch: { closesOn: { $gte: today }, cancelled: { $ne: true } } },
          ...(filter.excluded.length ? { processNumber: { $nin: filter.excluded } } : {}),
        },
      },
      {
        $set: {
          openUntil: {
            $min: { $map: { input: { $filter: { input: '$stages', cond: isOpen } }, in: '$$this.closesOn' } },
          },
        },
      },
      {
        $lookup: {
          from: Lead.collection.name,
          let: { processNumber: '$processNumber' },
          pipeline: [
            { $match: { Tenant: toObjectId(tenantId) } },
            { $match: { $expr: { $eq: ['$processNumber', '$$processNumber'] } } },
            {
              $project: {
                _id: 0,
                status: 1,
                User: 1,
                followUpOn: 1,
                notes: 1,
                proposalCents: 1,
                specialty: 1,
                stage: 1,
                client: 1,
                Case: 1,
              },
            },
          ],
          as: 'lead',
        },
      },
      { $set: { lead: { $first: '$lead' } } },
      {
        $set: {
          specialties: { $cond: [{ $ifNull: ['$lead.specialty', false] }, ['$lead.specialty'], '$specialties'] },
        },
      },
      { $match: { $and: [specialtyMatch(filter), statusMatch(filter)] } },
      {
        $set: {
          followUpDue: {
            $cond: [{ $and: [{ $ifNull: ['$lead.followUpOn', false] }, { $lte: ['$lead.followUpOn', today] }] }, 0, 1],
          },
        },
      },
      { $sort: { followUpDue: 1, openUntil: 1, processNumber: 1 } },
      {
        $facet: {
          items: [{ $skip: (filter.page - 1) * filter.limit }, { $limit: filter.limit }],
          total: [{ $count: 'n' }],
        },
      },
    ]);
    return {
      items: result.items.map((doc) => ({
        ...doc,
        CourtDivision: doc.CourtDivision.toString(),
        ...(doc.lead
          ? {
              lead: {
                ...doc.lead,
                ...(doc.lead.User ? { User: doc.lead.User.toString() } : {}),
                ...(doc.lead.Case ? { Case: doc.lead.Case.toString() } : {}),
              },
            }
          : {}),
      })),
      total: result.total[0]?.n ?? 0,
    };
  });

// Publications not cancelled since the first day, in the courts, naming one of the keys; the latest first.
export const listExpert = async ({
  courts,
  keys,
  since,
  page,
  limit,
}: ExpertFilter): Promise<{ items: ExpertDoc[]; total: number }> =>
  withDbTiming('prospecting.listExpert', async () => {
    const filter = {
      'experts.keys': { $in: keys },
      day: { $gte: since },
      court: { $in: courts },
      cancelledAt: { $exists: false },
    };
    const [docs, total] = await Promise.all([
      DjenPublication.find(filter)
        .select('processNumber court orgName CourtDivision className day text link experts')
        .sort({ day: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DjenPublication.countDocuments(filter),
    ]);
    const items = docs.map((doc) => ({
      id: doc._id.toString(),
      processNumber: doc.processNumber,
      court: doc.court,
      orgName: doc.orgName,
      ...(doc.CourtDivision ? { CourtDivision: doc.CourtDivision.toString() } : {}),
      ...(doc.className ? { className: doc.className } : {}),
      day: doc.day,
      text: doc.text,
      ...(doc.link ? { link: doc.link } : {}),
      experts: doc.experts.map(({ name, registration, reserve, keys }) => ({
        name,
        ...(registration ? { registration } : {}),
        reserve: Boolean(reserve),
        keys,
      })),
    }));
    return { items, total };
  });

export const findProcess = async (processNumber: string): Promise<ProspectProcessDoc | null> =>
  withDbTiming('prospecting.findProcess', async () => {
    const doc = await ProspectProcess.findOne({ processNumber })
      .select('processNumber court orgName className CourtDivision specialties stages parties lawyers experts')
      .lean();
    if (!doc) return null;
    return {
      processNumber: doc.processNumber,
      court: doc.court,
      orgName: doc.orgName,
      ...(doc.className ? { className: doc.className } : {}),
      ...(doc.CourtDivision ? { CourtDivision: doc.CourtDivision.toString() } : {}),
      specialties: doc.specialties,
      stages: doc.stages.map(({ stage, day, closesOn, cancelled }) => ({
        stage,
        day,
        ...(closesOn ? { closesOn } : {}),
        cancelled: Boolean(cancelled),
      })),
      parties: doc.parties.map(({ name, side }) => ({ name, side })),
      lawyers: doc.lawyers.map(({ name, oab, state, side }) => ({ name, oab, state, ...(side ? { side } : {}) })),
      experts: doc.experts.map(({ name, registration, reserve, keys }) => ({
        name,
        ...(registration ? { registration } : {}),
        reserve: Boolean(reserve),
        keys,
      })),
    };
  });

// The latest publications of the process, cancelled ones included (marked).
export const listProcessPublications = async (processNumber: string, limit: number): Promise<ProcessPublication[]> =>
  withDbTiming('prospecting.listProcessPublications', async () => {
    const docs = await DjenPublication.find({ processNumber })
      .select('day link text cancelledAt')
      .sort({ day: -1, _id: -1 })
      .limit(limit)
      .lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      day: doc.day,
      ...(doc.link ? { link: doc.link } : {}),
      text: doc.text,
      cancelled: Boolean(doc.cancelledAt),
    }));
  });

export const processExists = async (processNumber: string): Promise<boolean> =>
  withDbTiming('prospecting.processExists', async () => Boolean(await ProspectProcess.exists({ processNumber })));

const toLead = ({ _id, Tenant, User, Case, ...doc }: LeadDocument): LeadDoc => ({
  ...doc,
  id: _id.toString(),
  ...(User ? { User: User.toString() } : {}),
  ...(Case ? { Case: Case.toString() } : {}),
});

export const findLead = async (tenantId: string, processNumber: string): Promise<LeadDoc | null> =>
  withDbTiming('prospecting.findLead', async () => {
    const doc = await Lead.findOne(tenantScoped({ Tenant: tenantId, processNumber })).lean();
    return doc ? toLead(doc) : null;
  });

// Creates the office's lead of the process or changes it.
export const saveLead = async (
  tenantId: string,
  processNumber: string,
  { set, unset }: LeadChanges,
): Promise<LeadDoc> =>
  withDbTiming('prospecting.saveLead', async () => {
    const doc = await Lead.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, processNumber }),
      {
        $set: { ...set, processNumber },
        ...(unset.length ? { $unset: Object.fromEntries(unset.map((field) => [field, 1])) } : {}),
      },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    return toLead(doc as LeadDocument);
  });

// A member deleted from the office (AD-333): their areas and the leads assigned to them leave too.
export const unlinkCase = async (tenantId: string, caseId: string): Promise<void> =>
  withDbTiming('prospecting.unlinkCase', async () => {
    await Lead.updateMany(tenantScoped({ Tenant: tenantId, Case: caseId }), { $unset: { Case: 1 } });
  });

export const deleteByUser = async (tenantId: string, userId: string): Promise<void> =>
  withDbTiming('prospecting.deleteByUser', async () => {
    await Promise.all([
      ProspectArea.deleteMany(tenantScoped({ Tenant: tenantId, User: userId })),
      Lead.deleteMany(tenantScoped({ Tenant: tenantId, User: userId })),
    ]);
  });
