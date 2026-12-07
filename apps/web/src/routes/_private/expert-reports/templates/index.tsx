import { TEMPLATE_AREAS, type TemplateArea } from '@fielddesk/contracts';
import { Badge } from '@fielddesk/ui/components/badge';
import { Button } from '@fielddesk/ui/components/button';
import { DropdownMenuItem } from '@fielddesk/ui/components/dropdown-menu';
import { ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { Tabs, TabsList, TabsTrigger } from '@fielddesk/ui/components/tabs';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Card, CardAction, CardContent, CardHeader } from '@/components/page-card.js';
import { templateAreaLabel } from '@/components/report-labels.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type TemplateSummary, templatesQuery } from '@/query/report.js';
import { can, sessionQuery } from '@/query/session.js';
import { TemplateCreateForm } from './@components/template-create-form.js';
import { TemplateImportForm } from './@components/template-import-form.js';
import { TEMPLATE_LIBRARIES, type TemplatesSearch, templatesSearchSchema } from './@interface/templates.interface.js';

// Office templates by area (AD-204), in the order of `TEMPLATE_AREAS`, then no area. An area outside the list (old
// free text saved before AD-204) counts as no area, so it joins that table instead of opening a nameless one.
const areaOf = ({ area }: TemplateSummary): TemplateArea | undefined =>
  area && TEMPLATE_AREAS.includes(area) ? area : undefined;
const areaRank = (area?: TemplateArea): number => (area ? TEMPLATE_AREAS.indexOf(area) : TEMPLATE_AREAS.length);
const byArea = (templates: TemplateSummary[]): Array<[TemplateArea | undefined, TemplateSummary[]]> =>
  [...new Set(templates.map(areaOf))]
    .sort((a, b) => areaRank(a) - areaRank(b))
    .map((area) => [area, templates.filter((template) => areaOf(template) === area)]);

function TemplateList({
  templates,
  onOpen,
}: {
  templates: TemplateSummary[];
  onOpen: (template: TemplateSummary) => void;
}) {
  return (
    <DataTable>
      <Table>
        <TableHeader>
          <TableRow>
            {/* Fixed widths on the trailing columns line up the tables of every area; the template takes the rest. */}
            <TableHead>{t('template')}</TableHead>
            <TableHead className="w-48 min-w-48">{t('type')}</TableHead>
            <TableHead className="w-28 min-w-28">{t('sections')}</TableHead>
            <TableHead className="w-28 min-w-28" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {templates.map((template) => (
            <TableRow key={template.id} className="cursor-pointer" onClick={() => onOpen(template)}>
              <TableCell>
                <TableIdentity title={template.name} description={template.details} />
              </TableCell>
              <TableCell>
                <TableStack width="fit">{t(template.type)}</TableStack>
              </TableCell>
              <TableCell>
                <TableStack width="fit">{template.totalSections}</TableStack>
              </TableCell>
              <TableCell>
                {template.isDefault && (
                  <div className="flex justify-end">
                    <TableStatus variant="info">{t('standard')}</TableStatus>
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataTable>
  );
}

// BIB-01 to BIB-04: standard library (read-only, "Usar no escritório" in the detail) and office library by area.
export function TemplatesPage() {
  const navigate = useNavigate({ from: '/expert-reports/templates/' });
  const search = useSearch({ from: '/_private/expert-reports/templates/' });
  const library = search.library ?? 'standard';
  const { data: session } = useSuspenseQuery(sessionQuery);
  const query = useQuery(templatesQuery());
  const [dialog, setDialog] = useState<'create' | 'import' | null>(null);
  const canCreate = can(session, 'report_templates', 'create');
  const templates = (query.data ?? []).filter((template) => template.isDefault === (library === 'standard'));
  const open = (template: { id: string }) =>
    navigate({ to: '/expert-reports/templates/details', search: { id: template.id } });

  return (
    <Card asPage>
      <CardHeader
        title={t('report_templates')}
        description={t('report_templates_description')}
        menu={
          canCreate &&
          library === 'office' && (
            <DropdownMenuItem onClick={() => setDialog('import')}>{t('import_template')}</DropdownMenuItem>
          )
        }
      >
        {canCreate && library === 'office' && (
          <CardAction>
            <Button onClick={() => setDialog('create')}>{t('new_template')}</Button>
          </CardAction>
        )}
      </CardHeader>
      <Tabs
        value={library}
        onValueChange={(value) => navigate({ search: { library: value as TemplatesSearch['library'] }, replace: true })}
        className="px-(--card-spacing)"
      >
        <TabsList variant="line">
          {TEMPLATE_LIBRARIES.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(value === 'standard' ? 'standard_library' : 'office_library')}
              {query.data && (
                <Badge variant="secondary">
                  {query.data.filter((template) => template.isDefault === (value === 'standard')).length}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <CardContent className="gap-6">
        {query.isLoading ? (
          <DefaultLoading />
        ) : query.isError ? (
          <DefaultEmptyData
            title={t('load_error')}
            action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
          />
        ) : library === 'standard' ? (
          <TemplateList templates={templates} onOpen={open} />
        ) : !templates.length ? (
          <DefaultEmptyData title={t('no_office_templates_yet')} description={t('no_office_templates_hint')} />
        ) : (
          byArea(templates).map(([area, items]) => (
            <section key={area ?? ''} className="grid gap-3">
              <ItemTitle>{templateAreaLabel(area)}</ItemTitle>
              <TemplateList templates={items} onOpen={open} />
            </section>
          ))
        )}
      </CardContent>
      {dialog === 'create' && <TemplateCreateForm onClose={() => setDialog(null)} onDone={open} />}
      {dialog === 'import' && <TemplateImportForm onClose={() => setDialog(null)} onDone={open} />}
    </Card>
  );
}

export const Route = createFileRoute('/_private/expert-reports/templates/')({
  component: TemplatesPage,
  validateSearch: (search: Record<string, unknown>): TemplatesSearch => templatesSearchSchema.parse(search),
  staticData: { title: t('report_templates') },
});
