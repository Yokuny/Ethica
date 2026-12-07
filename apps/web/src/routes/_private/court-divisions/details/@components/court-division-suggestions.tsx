import type { CourtDivisionSuggestionField } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MessageSquareText, X } from 'lucide-react';
import { DataTable, TableStack } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { Panel } from '@/components/panel.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { courtDivisionSuggestionsQuery, voteCourtDivisionSuggestionMutation } from '@/query/court-division.js';

const FIELD_LABELS: Record<CourtDivisionSuggestionField, string> = {
  name: 'court_division',
  court: 'court',
  city: 'city',
  address: 'address',
  phones: 'phones',
  email: 'email',
  virtualDesk: 'virtual_desk',
};

// The API's `votes` counts correct and wrong ones; its `score` is correct minus wrong.
const confirmations = ({ votes, score }: { votes: number; score: number }) => (votes + score) / 2;

// Every value suggested for the division's fields (AD-321), a block of the division page: each office confirms or
// denies it, and the most confirmed one applies to all. Voting needs the `update` permission, reading does not.
export function CourtDivisionSuggestions({ divisionId, canVote }: { divisionId: string; canVote: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery(courtDivisionSuggestionsQuery(divisionId));
  const vote = useMutation(voteCourtDivisionSuggestionMutation(queryClient));
  const items = query.data ?? [];

  return (
    <Panel
      icon={<MessageSquareText />}
      title={t('suggestions')}
      description={t('court_division_suggestions_description')}
      empty={query.isSuccess && !items.length}
    >
      {query.isLoading ? (
        <DefaultLoading />
      ) : query.isError ? (
        <DefaultEmptyData
          title={t('load_error')}
          action={<Button onClick={() => void query.refetch()}>{t('try_again')}</Button>}
        />
      ) : !items.length ? (
        <DefaultEmptyData title={t('no_suggestions_yet')} />
      ) : (
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('field')}</TableHead>
                <TableHead>{t('value')}</TableHead>
                <TableHead>{t('confirmed_by')}</TableHead>
                {canVote && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <TableStack width="fit">{t(FIELD_LABELS[item.field])}</TableStack>
                  </TableCell>
                  <TableCell>
                    <TableStack width="text">{item.value || '—'}</TableStack>
                  </TableCell>
                  <TableCell>
                    <TableStack width="fit">
                      {`${t('confirmed_by')} ${confirmations(item)} ${t(confirmations(item) === 1 ? 'office_singular' : 'office_plural')}`}
                    </TableStack>
                  </TableCell>
                  {canVote && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {([true, false] as const).map((correct) => (
                          <Button
                            key={String(correct)}
                            type="button"
                            variant={item.myVote === correct ? 'secondary' : 'ghost'}
                            size="icon-sm"
                            aria-label={t(correct ? 'correct' : 'wrong')}
                            disabled={vote.isPending}
                            onClick={() => vote.mutate({ id: divisionId, suggestionId: item.id, correct })}
                          >
                            {correct ? <Check /> : <X />}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTable>
      )}
      {vote.error && (
        <ItemDescription role="alert" className="text-destructive line-clamp-none">
          {vote.error.message}
        </ItemDescription>
      )}
    </Panel>
  );
}
