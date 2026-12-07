import {
  type BrazilianState,
  type CasePartyInput,
  casePartyInputSchema,
  normalizeOab,
  oabSchema,
  partyNameKey,
  personNameKeys,
  type Specialty,
  TECHNICAL_ASSISTANCE_PHASES,
} from '@fielddesk/contracts';
import {
  areaStates,
  dateInDisplayTz,
  distanceKm,
  municipalitiesOf,
  municipalitiesWithin,
  municipalityByCode,
} from '@fielddesk/db';
import { COURT_STATES, courtsOfStates, courtTypeOf } from '@fielddesk/djen';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as caseService from '../case/case.service.js';
import * as courtDivisionService from '../case/court-division.service.js';
import * as partyService from '../case/party.service.js';
import * as authService from '../identity/auth.service.js';
import { sameRegistration } from './prospecting.registration.js';
import * as prospectingRepository from './prospecting.repository.js';
import type {
  AssistanceDoc,
  AssistanceItem,
  AssistanceResult,
  CloseLead,
  CreateCase,
  ExpertDoc,
  ExpertItem,
  ExpertResult,
  LeadChanges,
  LeadDoc,
  LeadRecord,
  LinkOrgan,
  ListAssistanceQuery,
  ListExpertQuery,
  MunicipalityOption,
  ProcessDetail,
  ProspectAreaData,
  ProspectAreaDoc,
  ProspectAreaInput,
  ProspectAreaRecord,
  ProspectAreasResult,
  UpdateLead,
} from './prospecting.schema.js';

const municipalityOf = (ibgeCode: number) => {
  const municipality = municipalityByCode(ibgeCode);
  if (!municipality) throw new CustomError('municipality_not_found', 400);
  return municipality;
};

const areaData = (input: ProspectAreaInput): ProspectAreaData => {
  if (input.kind === 'state') return input;
  if (input.kind === 'cities') {
    const ibgeCodes = [...new Set(input.ibgeCodes)];
    if (ibgeCodes.some((ibgeCode) => municipalityOf(ibgeCode).state !== input.state)) {
      throw new CustomError('invalid_data', 400);
    }
    return { ...input, ibgeCodes };
  }
  const { state, name, lat, lng } = municipalityOf(input.ibgeCode);
  return { ...input, state, city: name, location: { lat, lng } };
};

// The courts the areas reach (those of the states of each area).
const courtsOfAreas = (areas: ProspectAreaDoc[]): string[] => courtsOfStates([...new Set(areas.flatMap(areaStates))]);

// Where the areas look for divisions: the municipalities inside each radius, the cities listed and the whole states.
const divisionArea = (areas: ProspectAreaDoc[]) => ({
  ibgeCodes: [
    ...new Set(
      areas.flatMap((area) =>
        area.kind === 'radius'
          ? municipalitiesWithin(area.location, area.radiusKm).map(({ ibgeCode }) => ibgeCode)
          : area.kind === 'cities'
            ? area.ibgeCodes
            : [],
      ),
    ),
  ],
  states: [...new Set(areas.flatMap((area) => (area.kind === 'state' ? [area.state] : [])))],
});

const cityOptions = (ibgeCodes: number[]): MunicipalityOption[] =>
  ibgeCodes
    .flatMap((ibgeCode) => {
      const municipality = municipalityByCode(ibgeCode);
      return municipality ? [{ ibgeCode, name: municipality.name }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

// The area as the screen shows it: how many divisions and which courts it reaches.
const describe = async (area: ProspectAreaDoc): Promise<ProspectAreaRecord> => {
  const reach = {
    divisions: await courtDivisionService.countInArea(divisionArea([area])),
    courts: courtsOfAreas([area]),
  };
  const base = { id: area.id, state: area.state, specialties: area.specialties, ...reach };
  if (area.kind === 'state') return { ...base, kind: 'state' };
  if (area.kind === 'cities') return { ...base, kind: 'cities', cities: cityOptions(area.ibgeCodes) };
  return { ...base, kind: 'radius', ibgeCode: area.ibgeCode, city: area.city, radiusKm: area.radiusKm };
};

// The person's areas and, over the courts of all of them, the organs whose city is not known yet.
export const listAreas = async (tenantId: string, userId: string): Promise<ProspectAreasResult> => {
  const areas = await Promise.all((await prospectingRepository.listAreas(tenantId, userId)).map(describe));
  const courts = [...new Set(areas.flatMap((area) => area.courts))];
  const pendingOrgans = await prospectingRepository.pendingOrgans(courts);
  return {
    areas,
    pendingOrgans: pendingOrgans.map((organ) => ({ ...organ, states: COURT_STATES[organ.court] ?? [] })),
  };
};

export const listMunicipalities = (state: BrazilianState): MunicipalityOption[] =>
  municipalitiesOf(state).map(({ ibgeCode, name }) => ({ ibgeCode, name }));

// The cities of the state with a district (a division of the shared base placed in an IBGE municipality), by name.
export const listDistrictCities = async (state: BrazilianState): Promise<MunicipalityOption[]> =>
  cityOptions(await courtDivisionService.districtMunicipalities(state));

export const createArea = async (
  tenantId: string,
  userId: string,
  input: ProspectAreaInput,
): Promise<ProspectAreaRecord> => describe(await prospectingRepository.createArea(tenantId, userId, areaData(input)));

export const updateArea = async (
  tenantId: string,
  userId: string,
  id: string,
  input: ProspectAreaInput,
): Promise<ProspectAreaRecord> => {
  const area = await prospectingRepository.updateArea(tenantId, userId, id, areaData(input));
  if (!area) throw new CustomError('not_found', 404);
  return describe(area);
};

export const deleteArea = async (tenantId: string, userId: string, id: string): Promise<void> => {
  if (!(await prospectingRepository.deleteArea(tenantId, userId, id))) throw new CustomError('not_found', 404);
};

// The person says the organ's city: the organ joins (or creates) its division, and its publications and processes
// without a division get it. A court outside the person's areas, or a city outside the court's states, is refused.
export const linkOrgan = async (
  tenantId: string,
  userId: string,
  { court, organId: orgId, ibgeCode }: LinkOrgan,
): Promise<void> => {
  if (!courtsOfAreas(await prospectingRepository.listAreas(tenantId, userId)).includes(court)) {
    throw new CustomError('invalid_data', 400);
  }
  const { state, name: city, lat, lng } = municipalityOf(ibgeCode);
  if (!courtsOfStates([state]).includes(court)) throw new CustomError('invalid_data', 400);
  const orgName = await prospectingRepository.organName(court, orgId);
  if (!orgName) throw new CustomError('not_found', 404);
  const divisionId = await courtDivisionService.linkDjenOrgan({
    court,
    orgId,
    orgName,
    state,
    city,
    ibgeCode,
    location: { lat, lng },
  });
  await prospectingRepository.setOrganDivision(court, orgId, divisionId);
};

const EXPERT_PRACTICES = ['court_expert', 'both'];

// The person's areas or, for the office, those of its active people (an inactive person's areas do not count).
const areasOf = (
  tenantId: string,
  userId: string,
  office: boolean,
  members: { id: string; active: boolean }[],
): Promise<ProspectAreaDoc[]> =>
  office
    ? prospectingRepository.listOfficeAreas(
        tenantId,
        members.filter(({ active }) => active).map(({ id }) => id),
      )
    : prospectingRepository.listAreas(tenantId, userId);

const lawyerOab = ({ oab, state }: { oab: string; state: string }): string => (oab ? normalizeOab(state + oab) : '');

// The office's lead as the funnel form reads it; the responsible goes by name when still a member.
const leadOfView = (
  lead: NonNullable<AssistanceDoc['lead']>,
  nameById: Map<string, string>,
): NonNullable<AssistanceItem['lead']> => ({
  status: lead.status,
  ...(lead.User && nameById.has(lead.User) ? { user: { id: lead.User, name: nameById.get(lead.User) as string } } : {}),
  ...(lead.followUpOn ? { followUpOn: lead.followUpOn } : {}),
  ...(lead.notes ? { notes: lead.notes } : {}),
  ...(lead.proposalCents !== undefined ? { proposalCents: lead.proposalCents } : {}),
  ...(lead.specialty ? { specialty: lead.specialty } : {}),
  ...(lead.stage ? { stage: lead.stage } : {}),
  ...(lead.client ? { client: lead.client } : {}),
  ...(lead.Case ? { caseId: lead.Case } : {}),
});

// The name keys of the office's active experts: a process naming one of them may be an impediment.
const officeExpertKeys = (members: { name: string; active: boolean; practice: string }[]): Set<string> =>
  new Set(
    members
      .filter(({ active, practice }) => active && EXPERT_PRACTICES.includes(practice))
      .flatMap(({ name }) => personNameKeys(name)),
  );

// For a technical assistant: the processes with an open stage in the divisions of the areas (the person's, or the
// whole office's), without the ones where an expert of the office is the court's expert.
export const listAssistance = async (
  tenantId: string,
  userId: string,
  query: ListAssistanceQuery,
): Promise<AssistanceResult> => {
  const members = await authService.listMemberPractices(tenantId);
  const office = query.scope === 'office' || members.find(({ id }) => id === userId)?.practice === 'none';
  const areas = await areasOf(tenantId, userId, office, members);
  if (!areas.length) return { items: [], total: 0, needsArea: true };

  const divisions = await courtDivisionService.listInArea(divisionArea(areas));
  if (!divisions.length) return { items: [], total: 0 };

  const experts = members
    .filter(({ active, practice }) => active && EXPERT_PRACTICES.includes(practice))
    .map(({ name, professionalRegistration }) => ({
      keys: personNameKeys(name),
      registration: professionalRegistration ?? '',
    }));
  const expertKeys = officeExpertKeys(members);
  const divisionIds = divisions.map(({ id }) => id);
  // A process where an expert of the office is named with the same registration is the office's own nomination.
  const registered = experts.filter(({ registration }) => registration);
  const named = await prospectingRepository.namedExperts(
    divisionIds,
    registered.flatMap(({ keys }) => keys),
  );
  const excluded = named
    .filter((process) =>
      process.experts.some(
        (expert) =>
          expert.registration &&
          registered.some(
            ({ keys, registration }) =>
              expert.keys.some((key) => keys.includes(key)) &&
              sameRegistration(registration, expert.registration as string),
          ),
      ),
    )
    .map(({ processNumber }) => processNumber);
  const today = dateInDisplayTz(new Date());
  const { items, total } = await prospectingRepository.listAssistance(tenantId, {
    divisionIds,
    specialties: [...new Set<Specialty>(areas.flatMap(({ specialties }) => specialties))],
    hideUnconfirmed: query.hideUnconfirmed === 'true',
    status: query.status,
    today,
    excluded,
    page: query.page,
    limit: query.limit,
  });

  const divisionById = new Map(divisions.map((division) => [division.id, division]));
  // The distance to the nearest center of a radius area holding the division's municipality; none outside every radius.
  const radiusAreas = areas.flatMap((area) =>
    area.kind === 'radius'
      ? [
          {
            center: area.location,
            ibgeCodes: new Set(municipalitiesWithin(area.location, area.radiusKm).map(({ ibgeCode }) => ibgeCode)),
          },
        ]
      : [],
  );
  const distanceTo = (ibgeCode: number | undefined, place: { lat: number; lng: number }): number | undefined => {
    const holding = radiusAreas.filter((area) => ibgeCode !== undefined && area.ibgeCodes.has(ibgeCode));
    return holding.length ? Math.round(Math.min(...holding.map(({ center }) => distanceKm(center, place)))) : undefined;
  };
  const nameById = new Map(members.map(({ id, name }) => [id, name]));

  // A process whose open stage is not found (never expected: the aggregation keeps only those) is left out.
  const toItem = (doc: AssistanceDoc): AssistanceItem[] => {
    const { id, name, city, state, ibgeCode, location } = divisionById.get(doc.CourtDivision) as (typeof divisions)[0];
    const place = location ?? (ibgeCode === undefined ? undefined : municipalityByCode(ibgeCode));
    const distance = place && distanceTo(ibgeCode, place);
    const stage = doc.stages.find(({ closesOn, cancelled }) => closesOn === doc.openUntil && !cancelled);
    if (!stage) return [];
    const item: AssistanceItem = {
      processNumber: doc.processNumber,
      court: doc.court,
      courtType: courtTypeOf(doc.court),
      ...(doc.className ? { className: doc.className } : {}),
      division: {
        id,
        name,
        city,
        state,
        ...(distance !== undefined ? { distanceKm: distance } : {}),
      },
      stage: { stage: stage.stage, day: stage.day, closesOn: doc.openUntil },
      specialties: doc.specialties,
      ...(doc.experts.some(({ keys }) => keys.some((key) => expertKeys.has(key))) ? { impediment: 'possible' } : {}),
      ...(doc.lead ? { lead: leadOfView(doc.lead, nameById) } : {}),
    };
    return [item];
  };
  return { items: items.flatMap(toItem), total };
};

const EXPERT_DAYS = 15;
const EXCERPT_LENGTH = 400;

// The text folded as the name keys are (no accents, lowercase, single spaces), with the original index of each char.
const foldText = (text: string): { folded: string; origin: number[] } => {
  let folded = '';
  const origin: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    // A lone combining accent folds to nothing and is skipped.
    const char = /\s/.test(text[index] as string) ? ' ' : partyNameKey(text[index] as string);
    if (!char || (char === ' ' && folded.endsWith(' '))) continue;
    for (const piece of char) {
      folded += piece;
      origin.push(index);
    }
  }
  return { folded, origin };
};

// Up to 400 characters of the text around the first occurrence of the name (accents and case ignored), or its start.
const excerptOf = (text: string, name: string): string => {
  const { folded, origin } = foldText(text);
  const at = folded.indexOf(partyNameKey(name));
  if (at < 0) return text.slice(0, EXCERPT_LENGTH).trim();
  const begin = origin[at] as number;
  const start = Math.max(
    0,
    Math.min(begin - Math.floor((EXCERPT_LENGTH - name.length) / 2), text.length - EXCERPT_LENGTH),
  );
  return text.slice(start, start + EXCERPT_LENGTH).trim();
};

const daysBefore = (day: string, days: number): string => {
  const date = new Date(`${day}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

// For a court expert: the publications of the last 15 days, in the courts of the areas, that name the person (or an
// expert of the office), each with who was named, whether the registration confirms it and whether the office assists
// a party in the same process.
export const listExpert = async (tenantId: string, userId: string, query: ListExpertQuery): Promise<ExpertResult> => {
  const members = await authService.listMemberPractices(tenantId);
  const office = query.scope === 'office' || members.find(({ id }) => id === userId)?.practice === 'none';
  const areas = await areasOf(tenantId, userId, office, members);
  if (!areas.length) return { items: [], total: 0, needsArea: true };
  const people = members
    .filter(({ active, practice }) => active && EXPERT_PRACTICES.includes(practice))
    .filter(({ id }) => office || id === userId)
    .map((member) => ({ ...member, keys: personNameKeys(member.name) }));
  if (!people.length) return { items: [], total: 0 };

  const { items, total } = await prospectingRepository.listExpert({
    courts: courtsOfAreas(areas),
    keys: [...new Set(people.flatMap(({ keys }) => keys))],
    since: daysBefore(dateInDisplayTz(new Date()), EXPERT_DAYS),
    page: query.page,
    limit: query.limit,
  });

  const [impeded, divisions] = await Promise.all([
    caseService.technicalAssistanceNumbers(tenantId, [...new Set(items.map(({ processNumber }) => processNumber))]),
    courtDivisionService.listByIds([...new Set(items.flatMap(({ CourtDivision }) => CourtDivision ?? []))]),
  ]);
  const impededNumbers = new Set(impeded);
  const divisionById = new Map(divisions.map((division) => [division.id, division]));

  const toItem = (doc: ExpertDoc): ExpertItem => {
    const named = people.flatMap((person) => {
      const expert = doc.experts.find(({ keys }) => keys.some((key) => person.keys.includes(key)));
      return expert ? [{ person, expert }] : [];
    });
    const division = doc.CourtDivision ? divisionById.get(doc.CourtDivision) : undefined;
    return {
      id: doc.id,
      processNumber: doc.processNumber,
      court: doc.court,
      courtType: courtTypeOf(doc.court),
      ...(doc.className ? { className: doc.className } : {}),
      day: doc.day,
      ...(doc.link ? { link: doc.link } : {}),
      orgName: doc.orgName,
      ...(division ? { division } : {}),
      excerpt: excerptOf(doc.text, named[0]?.expert.name ?? ''),
      matches: named.map(({ person, expert }) => ({
        userId: person.id,
        name: person.name,
        role: expert.reserve ? 'reserve' : 'nominated',
        possibleHomonym:
          !person.professionalRegistration ||
          !expert.registration ||
          !sameRegistration(person.professionalRegistration, expert.registration),
      })),
      impediment: impededNumbers.has(doc.processNumber),
    };
  };
  return { items: items.map(toItem), total };
};

const PROCESS_PUBLICATIONS = 20;

// The details page of a process the reading knows: the open stage with the earliest deadline (none when every
// deadline passed), the division when the organ is placed and the office's lead; else a 404.
export const getProcess = async (tenantId: string, processNumber: string): Promise<ProcessDetail> => {
  const process = await prospectingRepository.findProcess(processNumber);
  if (!process) throw new CustomError('not_found', 404);
  const [members, lead, divisions, publications, workedWith, partiesWorkedWith] = await Promise.all([
    authService.listMemberPractices(tenantId),
    prospectingRepository.findLead(tenantId, processNumber),
    process.CourtDivision ? courtDivisionService.listByIds([process.CourtDivision]) : Promise.resolve([]),
    prospectingRepository.listProcessPublications(processNumber, PROCESS_PUBLICATIONS),
    partyService.countCasesByLawyerOab(tenantId, process.lawyers.map(lawyerOab).filter(Boolean)),
    partyService.countCasesByPartyName(
      tenantId,
      process.parties.map(({ name }) => name),
    ),
  ]);
  const today = dateInDisplayTz(new Date());
  const open = process.stages
    .filter(({ closesOn, cancelled }) => closesOn && closesOn >= today && !cancelled)
    .sort((a, b) => (a.closesOn as string).localeCompare(b.closesOn as string))[0];
  const division = divisions[0];
  const expertKeys = officeExpertKeys(members);
  return {
    processNumber: process.processNumber,
    court: process.court,
    courtType: courtTypeOf(process.court),
    ...(process.className ? { className: process.className } : {}),
    orgName: process.orgName,
    ...(division
      ? { division: { id: division.id, name: division.name, city: division.city, state: division.state } }
      : {}),
    ...(open ? { stage: { stage: open.stage, day: open.day, closesOn: open.closesOn as string } } : {}),
    stages: [...process.stages].sort((a, b) => b.day.localeCompare(a.day)),
    specialties: lead?.specialty ? [lead.specialty] : process.specialties,
    parties: process.parties.map((party) => ({
      ...party,
      workedWith: partiesWorkedWith[partyNameKey(party.name)] ?? 0,
    })),
    lawyers: process.lawyers.map((lawyer) => ({ ...lawyer, workedWith: workedWith[lawyerOab(lawyer)] ?? 0 })),
    experts: process.experts.map(({ name, registration, reserve }) => ({
      name,
      ...(registration ? { registration } : {}),
      reserve,
    })),
    ...(process.experts.some(({ keys }) => keys.some((key) => expertKeys.has(key))) ? { impediment: 'possible' } : {}),
    publications,
    ...(lead ? { lead: leadOfView(lead, new Map(members.map(({ id, name }) => [id, name]))) } : {}),
  };
};

const toLeadRecord = ({ User, Case, ...lead }: LeadDoc): LeadRecord => ({
  ...lead,
  ...(User ? { userId: User } : {}),
  ...(Case ? { caseId: Case } : {}),
});

// The lead of a process the reading knows, or a 404.
const leadOf = async (tenantId: string, processNumber: string): Promise<LeadDoc | null> => {
  if (!(await prospectingRepository.processExists(processNumber))) throw new CustomError('not_found', 404);
  return prospectingRepository.findLead(tenantId, processNumber);
};

// Creates or moves the office's lead. A closed lead only takes notes; a discarded one only comes back to an open
// status. `null` (or empty notes) clears a field.
export const updateLead = async (tenantId: string, processNumber: string, input: UpdateLead): Promise<LeadRecord> => {
  const lead = await leadOf(tenantId, processNumber);
  const fields = Object.keys(input);
  if (lead?.status === 'closed' && fields.some((field) => field !== 'notes')) {
    throw new CustomError('request_conflict', 409);
  }
  if (lead?.status === 'discarded' && !input.status) throw new CustomError('request_conflict', 409);
  // Only a new responsible must be active; keeping the current one (even if since deactivated) is fine.
  if (input.userId && input.userId !== lead?.User && !(await authService.userIsActive(tenantId, input.userId))) {
    throw new CustomError('invalid_data', 400);
  }
  const changes: LeadChanges = { set: {}, unset: lead?.status === 'discarded' ? ['discardedAt'] : [] };
  for (const [field, value] of Object.entries(input)) {
    const name = field === 'userId' ? 'User' : field;
    if (value === null || value === '') changes.unset.push(name);
    else changes.set[name] = value;
  }
  return toLeadRecord(await prospectingRepository.saveLead(tenantId, processNumber, changes));
};

// The office drops the process; a closed lead stays with its service.
export const discardLead = async (tenantId: string, processNumber: string): Promise<LeadRecord> => {
  const lead = await leadOf(tenantId, processNumber);
  if (lead?.status === 'closed') throw new CustomError('request_conflict', 409);
  if (lead?.status === 'discarded') return toLeadRecord(lead);
  const changes: LeadChanges = { set: { status: 'discarded', discardedAt: new Date() }, unset: [] };
  return toLeadRecord(await prospectingRepository.saveLead(tenantId, processNumber, changes));
};

// The lead became a technical assistance service of the office for the same process.
export const closeLead = async (
  tenantId: string,
  processNumber: string,
  { caseId, client }: CloseLead,
): Promise<LeadRecord> => {
  const lead = await leadOf(tenantId, processNumber);
  // Closing again with the same service changes nothing; another service is a conflict. A lead whose service
  // was deleted (AD-338) can be closed again.
  if (lead?.status === 'closed' && lead.Case) {
    if (lead.Case !== caseId) throw new CustomError('request_conflict', 409);
    return toLeadRecord(lead);
  }
  const service = await caseService.getCase(tenantId, caseId);
  if (service.serviceType !== 'technical_assistance' || service.processNumber !== processNumber) {
    throw new CustomError('not_found', 404);
  }
  const changes: LeadChanges = {
    set: { status: 'closed', Case: caseId, client, closedAt: new Date() },
    unset: ['discardedAt'],
  };
  return toLeadRecord(await prospectingRepository.saveLead(tenantId, processNumber, changes));
};

const MAX_PARTIES = 30;

const cut = (text: string, max: number): string => text.trim().slice(0, max).trim();

// The registration of the technical assistance service, filled from the reading and cut to what the form accepts:
// a party whose name does not fit is left out, an OAB out of the pattern goes without OAB, a lawyer without a side
// stays out. The client is for the person to mark.
export const prefillLead = async (tenantId: string, processNumber: string): Promise<CreateCase> => {
  const process = await prospectingRepository.findProcess(processNumber);
  if (!process) throw new CustomError('not_found', 404);
  const division = process.CourtDivision
    ? await courtDivisionService.findCourtDivision(tenantId, process.CourtDivision)
    : null;
  const candidates: CasePartyInput[] = [
    ...process.parties.map(({ name, side }) => ({ side, type: 'party' as const, name })),
    ...process.lawyers.flatMap(({ name, oab, state, side }) => {
      if (!side) return [];
      const parsed = oabSchema.safeParse(state + oab);
      return [{ side, type: 'lawyer' as const, name, ...(parsed.success && parsed.data ? { oab: parsed.data } : {}) }];
    }),
  ];
  const parties = candidates
    .map((party) => casePartyInputSchema.safeParse(party))
    .flatMap((parsed) => (parsed.success ? [parsed.data] : []))
    .slice(0, MAX_PARTIES);
  return {
    serviceType: 'technical_assistance',
    phase: TECHNICAL_ASSISTANCE_PHASES[0],
    processNumber: process.processNumber,
    courtType: courtTypeOf(process.court),
    court: cut(process.court, 20),
    ...(division
      ? { division: cut(division.name, 120), district: cut(division.city, 120) }
      : { division: cut(process.orgName, 120) }),
    subject: cut(process.className || 'Assistência técnica', 500),
    parties,
  };
};

// `user:deleted` (AD-333): the areas and leads of a member deleted from the office.
export const deleteByUser = (tenantId: string, userId: string) => prospectingRepository.deleteByUser(tenantId, userId);

// Service deleted (`case:deleted`, AD-338): the lead stays, only the link to the service leaves.
export const unlinkCase = (tenantId: string, caseId: string) => prospectingRepository.unlinkCase(tenantId, caseId);
