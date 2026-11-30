import { type BrazilianState, normalizeOab, personNameKeys, type Specialty } from '@ethica/contracts';
import { dateInDisplayTz, distanceKm, municipalitiesOf, municipalitiesWithin, municipalityByCode } from '@ethica/db';
import { COURT_STATES, courtsOfStates } from '@ethica/djen';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as courtDivisionService from '../case/court-division.service.js';
import * as partyService from '../case/party.service.js';
import * as authService from '../identity/auth.service.js';
import * as prospectingRepository from './prospecting.repository.js';
import type {
  AssistanceDoc,
  AssistanceItem,
  AssistanceResult,
  LinkOrgan,
  ListAssistanceQuery,
  MunicipalityOption,
  ProspectAreaData,
  ProspectAreaDoc,
  ProspectAreaInput,
  ProspectAreaRecord,
  ProspectAreasResult,
} from './prospecting.schema.js';

const municipalityOf = (ibgeCode: number) => {
  const municipality = municipalityByCode(ibgeCode);
  if (!municipality) throw new CustomError('municipality_not_found', 400);
  return municipality;
};

const areaData = (input: ProspectAreaInput): ProspectAreaData => {
  const { state, name, lat, lng } = municipalityOf(input.ibgeCode);
  return { ...input, state, city: name, location: { lat, lng } };
};

// The area as the screen shows it: how many divisions and which courts its radius reaches.
const describe = async ({ location, ...area }: ProspectAreaDoc): Promise<ProspectAreaRecord> => {
  const municipalities = municipalitiesWithin(location, area.radiusKm);
  return {
    ...area,
    divisions: await courtDivisionService.countInMunicipalities(municipalities.map(({ ibgeCode }) => ibgeCode)),
    courts: courtsOfStates([...new Set(municipalities.map(({ state }) => state))]),
  };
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
// without a division get it. A city outside the court's states is refused.
export const linkOrgan = async ({ court, organId: orgId, ibgeCode }: LinkOrgan): Promise<void> => {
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

// "CREA-SC 184822-0" and "sc1848220" are the same registration.
const normalizeRegistration = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

// Matches the raw registration of a publication equal to the normalized one, whatever the punctuation or case.
const registrationPattern = (normalized: string): RegExp =>
  new RegExp(`^[^A-Za-z0-9]*${normalized.split('').join('[^A-Za-z0-9]*')}[^A-Za-z0-9]*$`, 'i');

const lawyerOab = ({ oab, state }: { oab: string; state: string }): string => (oab ? normalizeOab(state + oab) : '');

// For a technical assistant: the processes with an open stage in the divisions of the areas (the person's, or the
// whole office's), without the ones where an expert of the office is the court's expert.
export const listAssistance = async (
  tenantId: string,
  userId: string,
  query: ListAssistanceQuery,
): Promise<AssistanceResult> => {
  const members = await authService.listMemberPractices(tenantId);
  const office = query.scope === 'office' || members.find(({ id }) => id === userId)?.practice === 'none';
  const areas = office
    ? await prospectingRepository.listOfficeAreas(tenantId)
    : await prospectingRepository.listAreas(tenantId, userId);
  if (!areas.length) return { items: [], total: 0, needsArea: true };

  const ibgeCodes = areas.flatMap((area) =>
    municipalitiesWithin(area.location, area.radiusKm).map(({ ibgeCode }) => ibgeCode),
  );
  const divisions = await courtDivisionService.listInMunicipalities([...new Set(ibgeCodes)]);
  if (!divisions.length) return { items: [], total: 0 };

  const experts = members
    .filter(({ practice }) => EXPERT_PRACTICES.includes(practice))
    .map(({ name, professionalRegistration }) => ({
      keys: personNameKeys(name),
      registration: professionalRegistration ? normalizeRegistration(professionalRegistration) : '',
    }));
  const expertKeys = new Set(experts.flatMap(({ keys }) => keys));
  const today = dateInDisplayTz(new Date());
  const { items, total } = await prospectingRepository.listAssistance(tenantId, {
    divisionIds: divisions.map(({ id }) => id),
    specialties: areas.some(({ specialties }) => !specialties.length)
      ? undefined
      : [...new Set<Specialty>(areas.flatMap(({ specialties }) => specialties))],
    hideUnconfirmed: query.hideUnconfirmed === 'true',
    status: query.status,
    today,
    impediments: experts
      .filter(({ registration }) => registration)
      .map(({ keys, registration }) => ({ keys, registration: registrationPattern(registration) })),
    page: query.page,
    limit: query.limit,
  });

  const workedWith = await partyService.countCasesByLawyerOab(
    tenantId,
    items.flatMap(({ lawyers }) => lawyers.map(lawyerOab)).filter(Boolean),
  );
  const divisionById = new Map(divisions.map((division) => [division.id, division]));
  const nameById = new Map(members.map(({ id, name }) => [id, name]));

  const toItem = (doc: AssistanceDoc): AssistanceItem => {
    const { id, name, city, state, ibgeCode, location } = divisionById.get(doc.CourtDivision) as (typeof divisions)[0];
    const place = location ?? (municipalityByCode(ibgeCode) as { lat: number; lng: number });
    const stage = doc.stages.find(({ closesOn, cancelled }) => closesOn === doc.openUntil && !cancelled);
    const lead = doc.lead;
    return {
      processNumber: doc.processNumber,
      court: doc.court,
      ...(doc.className ? { className: doc.className } : {}),
      division: {
        id,
        name,
        city,
        state,
        distanceKm: Math.round(Math.min(...areas.map((area) => distanceKm(area.location, place)))),
      },
      stage: {
        stage: stage?.stage ?? doc.stages[0].stage,
        day: stage?.day ?? doc.stages[0].day,
        closesOn: doc.openUntil,
      },
      specialties: doc.specialties,
      parties: doc.parties.map(({ name, side }) => ({ name, side })),
      lawyers: doc.lawyers.map((lawyer) => ({
        name: lawyer.name,
        oab: lawyer.oab,
        state: lawyer.state,
        ...(lawyer.side ? { side: lawyer.side } : {}),
        workedWith: workedWith[lawyerOab(lawyer)] ?? 0,
      })),
      experts: doc.experts.map(({ name, registration, reserve }) => ({
        name,
        ...(registration ? { registration } : {}),
        reserve: Boolean(reserve),
      })),
      ...(doc.experts.some(({ keys }) => keys.some((key) => expertKeys.has(key))) ? { impediment: 'possible' } : {}),
      ...(lead
        ? {
            lead: {
              status: lead.status,
              ...(lead.User && nameById.has(lead.User)
                ? { user: { id: lead.User, name: nameById.get(lead.User) as string } }
                : {}),
              ...(lead.followUpOn ? { followUpOn: lead.followUpOn } : {}),
            },
          }
        : {}),
    };
  };
  return { items: items.map(toItem), total };
};
