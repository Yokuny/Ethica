import type { CourtDivisionSuggestionField } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { ItemDescription } from '@ethica/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ethica/ui/components/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { TableStack } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { DefaultLoading } from '@/components/default-loading.js';
import { FormDialog } from '@/components/form-dialog.js';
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

// Every value suggested for the division's fields (AD-321): each office confirms or denies it, and the most
// confirmed one applies to all. Voting needs the `update` permission, reading does not.
export function CourtDivisionSuggestions({
  divisionId,
  canVote,
  onClose,
}: {
  divisionId: string;
  canVote: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const query = useQuery(courtDivisionSuggestionsQuery(divisionId));
  const vote = useMutation(voteCourtDivisionSuggestionMutation(queryClient));
  const items = query.data ?? [];

  return (
    <FormDialog
      title={t('suggestions')}
      description={t('court_division_suggestions_description')}
      size="lg"
      onClose={onClose}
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
      )}
      {vote.error && (
        <ItemDescription role="alert" className="text-destructive line-clamp-none">
          {vote.error.message}
        </ItemDescription>
      )}
    </FormDialog>
  );
}
