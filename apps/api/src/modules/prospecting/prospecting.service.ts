import type { BrazilianState } from '@ethica/contracts';
import { municipalitiesOf, municipalitiesWithin, municipalityByCode } from '@ethica/db';
import { COURT_STATES, courtsOfStates } from '@ethica/djen';
import { CustomError } from '../../middlewares/error-handler.middleware.js';
import * as courtDivisionService from '../case/court-division.service.js';
import * as prospectingRepository from './prospecting.repository.js';
import type {
  LinkOrgan,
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
