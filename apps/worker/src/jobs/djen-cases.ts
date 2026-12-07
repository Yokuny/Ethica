import { CourtPublication, listTrackedCases } from '@fielddesk/db';
import { cleanText, type DjenClient, publicationSummary } from '@fielddesk/djen';

// Publications of the tracked cases (job `djen_read_cases`, AD-360): once a day, every process the automation
// follows is asked to the DJEN by its number, from the day of the last publication kept (the first reading brings the
// whole history). Tenant-free, one copy per publication. A cancelled publication is not kept. An error of the DJEN
// fails the job and the queue tries again; what was already written stays, and the next run starts from it.
export const readCasePublications = async (
  djen: DjenClient,
  now: Date,
): Promise<{ processes: number; read: number; kept: number }> => {
  const numbers = [...new Set((await listTrackedCases(now)).map((item) => item.processNumber))];
  const result = { processes: numbers.length, read: 0, kept: 0 };
  for (const processNumber of numbers) {
    const last = await CourtPublication.findOne({ processNumber }, { day: 1 }).sort({ day: -1 }).lean();
    for await (const page of djen.byProcess({ processNumber, from: last?.day })) {
      for (const item of page.items) {
        result.read += 1;
        if (item.data_cancelamento) continue;
        const text = cleanText(item.texto);
        const { upsertedCount } = await CourtPublication.updateOne(
          { djenId: item.id },
          {
            $set: {
              processNumber,
              day: item.data_disponibilizacao,
              kind: item.tipoComunicacao?.trim() || 'Comunicação',
              orgName: item.nomeOrgao?.trim() || undefined,
              summary: publicationSummary(text),
              text,
              link: item.link || undefined,
            },
          },
          { upsert: true },
        );
        result.kept += upsertedCount;
      }
    }
  }
  return result;
};
