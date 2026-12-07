import { ItemDescription } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { FileText, Gavel, ListChecks, Scale, Users } from 'lucide-react';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { Panel, PanelGroup } from '@/components/panel.js';
import { sideLabel } from '@/components/party-labels.js';
import { WorkedTogether } from '@/components/worked-together.js';
import { formatDate } from '@/lib/helpers/formatDate.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { ProcessDetail } from '@/query/prospecting.js';

const day = (value: string) => formatDate(new Date(`${value}T12:00:00`));

// Search shortcuts of a lawyer (name + OAB), opened by the person in a new tab.
export function lawyerSearches(lawyer: { name: string; oab: string }) {
  const query = [`"${lawyer.name}"`, lawyer.oab && `OAB ${lawyer.oab}`].filter(Boolean).join(' ');
  const google = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  return [
    { label: 'Google', href: google(query) },
    { label: 'Instagram', href: google(`${query} site:instagram.com`) },
    { label: 'LinkedIn', href: google(`${query} site:linkedin.com`) },
  ];
}

// What the reading knows of the process, one collapsible block each (AD-312): parties and lawyers (with the office's
// services in common, AD-344 and the search shortcuts), the court's experts, the stages and the latest publications.
export function ProcessPanels({ process }: { process: ProcessDetail }) {
  const side = (value: Parameters<typeof sideLabel>[0]) => sideLabel(value, process.courtType);
  return (
    <PanelGroup>
      <Panel icon={<Users />} title={t('parties')} empty={!process.parties.length}>
        {process.parties.length > 0 && (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('name')}</TableHead>
                  <TableHead>{t('side')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {process.parties.map((party) => (
                  <TableRow key={`${party.side}-${party.name}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TableStack width="text">{party.name}</TableStack>
                        <WorkedTogether count={party.workedWith} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{side(party.side)}</TableStack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </Panel>
      <Panel icon={<Scale />} title={t('lawyers')} empty={!process.lawyers.length}>
        {process.lawyers.length > 0 && (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('lawyer')}</TableHead>
                  <TableHead>{t('side')}</TableHead>
                  <TableHead>{t('web_search')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {process.lawyers.map((lawyer) => (
                  <TableRow key={`${lawyer.name}-${lawyer.state}-${lawyer.oab}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TableIdentity
                          title={lawyer.name}
                          description={lawyer.oab ? `OAB/${lawyer.state} ${lawyer.oab}` : undefined}
                        />
                        <WorkedTogether count={lawyer.workedWith} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{lawyer.side ? side(lawyer.side) : '—'}</TableStack>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        {lawyerSearches(lawyer).map((search) => (
                          <ItemDescription
                            key={search.label}
                            className="link text-xs"
                            render={<a href={search.href} target="_blank" rel="noopener noreferrer" />}
                          >
                            {search.label}
                          </ItemDescription>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </Panel>
      <Panel icon={<Gavel />} title={t('experts')} empty={!process.experts.length}>
        {process.experts.length > 0 && (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('court_expert')}</TableHead>
                  <TableHead>{t('situation')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {process.experts.map((expert) => (
                  <TableRow key={expert.name}>
                    <TableCell>
                      <TableIdentity title={expert.name} description={expert.registration} />
                    </TableCell>
                    <TableCell>
                      <TableStatus variant={expert.reserve ? 'info' : 'success'}>
                        {t(expert.reserve ? 'in_reserve' : 'nominated_person')}
                      </TableStatus>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </Panel>
      <Panel icon={<ListChecks />} title={t('stages')} empty={!process.stages.length}>
        {process.stages.length > 0 && (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('stage')}</TableHead>
                  <TableHead>{t('day')}</TableHead>
                  <TableHead>{t('deadline')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {process.stages.map((stage) => (
                  <TableRow key={`${stage.stage}-${stage.day}-${stage.closesOn}`}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <TableStack width="fit">{t(stage.stage)}</TableStack>
                        {stage.cancelled && <TableStatus variant="neutral">{t('canceled')}</TableStatus>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{day(stage.day)}</TableStack>
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">{stage.closesOn ? day(stage.closesOn) : '—'}</TableStack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </Panel>
      <Panel icon={<FileText />} title={t('publications')} empty={!process.publications.length}>
        {process.publications.length > 0 && (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('day')}</TableHead>
                  <TableHead>{t('text')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {process.publications.map((publication) => (
                  <TableRow key={publication.id} className="align-top">
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <TableStack width="fit">{day(publication.day)}</TableStack>
                        {publication.cancelled && <TableStatus variant="neutral">{t('canceled')}</TableStatus>}
                        {publication.link && (
                          <ItemDescription
                            className="link text-xs"
                            render={<a href={publication.link} target="_blank" rel="noopener noreferrer" />}
                          >
                            {t('open_publication')}
                          </ItemDescription>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <ItemDescription className="line-clamp-none min-w-64 whitespace-pre-line text-xs">
                        {publication.text}
                      </ItemDescription>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </Panel>
    </PanelGroup>
  );
}
