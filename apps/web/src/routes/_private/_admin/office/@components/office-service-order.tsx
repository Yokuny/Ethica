import {
  formatServiceOrder,
  SERVICE_ORDER_MARKERS,
  SERVICE_ORDER_PATTERN_DEFAULT,
  type ServiceOrderSettings,
  serviceOrderSettingsSchema,
} from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form } from '@fielddesk/ui/components/form';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { DefaultLoading } from '@/components/default-loading.js';
import { NumberField, TextField } from '@/components/form-fields.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { serviceOrderQuery, setServiceOrderMutation } from '../@query/office.js';

const thisYear = (): number => new Date().getFullYear();
// Splits the pattern keeping each marker as its own part.
// Ready patterns (AD-210): the suggested one (ETH-2026-001) and the number first (001-2026-ETH).
const PATTERN_CHOICES = [SERVICE_ORDER_PATTERN_DEFAULT, '[NUMERO]-[ANO]-[SIGLA]'];
const MARKER = /(\[SIGLA\]|\[ANO\]|\[NUMERO\])/;

// NLA-01: "O escritório já tem número de controle de OS?" Yes → prefix, year and the last number used;
// no → creates the sequence starting at 001. The next service registered gets the following number.
// "Personalizar padrão" opens the pattern with markers and the digits of the number (AD-172).
export function OfficeServiceOrder() {
  const query = useQuery(serviceOrderQuery);
  if (query.isLoading) return <DefaultLoading />;
  return <ServiceOrderForm current={query.data ?? null} />;
}

function ServiceOrderForm({ current }: { current: ServiceOrderSettings | null }) {
  const queryClient = useQueryClient();
  const mutation = useMutation(setServiceOrderMutation(queryClient));
  // Without a sequence, the screen first asks whether the office already has one.
  const [hasControl, setHasControl] = useState<boolean | null>(current ? true : null);
  const [customizing, setCustomizing] = useState(false);
  const form = useForm<ServiceOrderSettings>({
    resolver: zodResolver(serviceOrderSettingsSchema),
    defaultValues: current ?? {
      pattern: SERVICE_ORDER_PATTERN_DEFAULT,
      prefix: '',
      digits: 3,
      year: thisYear(),
      last: 0,
    },
  });
  const { control } = form;
  const values = useWatch({ control });
  const pattern = values.pattern ?? '';
  const withPrefix = pattern.includes('[SIGLA]');
  const withYear = pattern.includes('[ANO]');
  // Without the year in the pattern the number never restarts.
  const next =
    pattern.includes('[NUMERO]') && values.year && values.digits && (values.prefix || !withPrefix)
      ? formatServiceOrder({
          pattern,
          prefix: (values.prefix ?? '').toUpperCase(),
          digits: values.digits,
          year: values.year,
          last: !withYear || values.year === thisYear() ? (values.last ?? 0) + 1 : 1,
        })
      : undefined;

  function applyPattern(choice: string) {
    form.setValue('pattern', choice, { shouldDirty: true });
    form.setValue('digits', 3, { shouldDirty: true });
  }

  function onSubmit(data: ServiceOrderSettings) {
    mutation.mutate(data, {
      onSuccess: (saved) => {
        form.reset(saved);
        toast.success(t('changes_saved'));
      },
      onError: (error) => toast.error(error.message),
    });
  }

  if (hasControl === null) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ItemTitle>{t('office_has_service_order_question')}</ItemTitle>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setHasControl(true)}>
            {t('yes_i_have_service_order')}
          </Button>
          <Button variant="outline" onClick={() => setHasControl(false)}>
            {t('create_service_order_sequence')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col items-start gap-4">
        {/* The fields in the order of the pattern (AD-210): [SIGLA]-[ANO]-[NUMERO] or [NUMERO]-[ANO]-[SIGLA]. */}
        <div className="flex w-full items-end gap-2">
          {pattern.split(MARKER).map((part, index) => {
            const key = `${index}${part}`;
            if (part === '[SIGLA]')
              return (
                <div key={key} className="min-w-0 flex-1">
                  <TextField control={control} name="prefix" label={t('service_order_prefix')} placeholder="ETH" />
                </div>
              );
            if (part === '[ANO]')
              return (
                <div key={key} className="min-w-0 flex-1">
                  <NumberField
                    control={control}
                    name="year"
                    label={t('year')}
                    placeholder={String(thisYear())}
                    min={2000}
                  />
                </div>
              );
            if (part === '[NUMERO]')
              return hasControl ? (
                <div key={key} className="min-w-0 flex-1">
                  <NumberField
                    control={control}
                    name="last"
                    label={t('last_service_order_number')}
                    placeholder="0"
                    min={0}
                  />
                </div>
              ) : null;
            return part.trim() ? (
              <ItemTitle key={key} className="shrink-0 pb-2.5 text-muted-foreground">
                {part.trim()}
              </ItemTitle>
            ) : null;
          })}
        </div>
        {customizing && (
          <div className="grid w-full gap-4 rounded-lg border p-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <TextField
                  control={control}
                  name="pattern"
                  label={t('service_order_pattern')}
                  placeholder={SERVICE_ORDER_PATTERN_DEFAULT}
                />
              </div>
              <NumberField control={control} name="digits" label={t('number_digits')} placeholder="3" min={1} />
            </div>
            <ItemDescription className="line-clamp-none">
              {t('service_order_pattern_hint')} {SERVICE_ORDER_MARKERS.join(' · ')}
            </ItemDescription>
            {!withYear && (
              <ItemDescription className="line-clamp-none">{t('service_order_without_year_hint')}</ItemDescription>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <ItemDescription>{t('service_order_ready_patterns')}</ItemDescription>
              {PATTERN_CHOICES.map((choice) => (
                <Button key={choice} type="button" variant="outline" onClick={() => applyPattern(choice)}>
                  {choice}
                </Button>
              ))}
            </div>
          </div>
        )}
        {next && (
          <ItemDescription className="line-clamp-none">
            {t('next_service_order')}: <strong>{next}</strong>
          </ItemDescription>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending || (Boolean(current) && !form.formState.isDirty)}>
            {t(current ? 'save' : 'create_service_order_sequence')}
          </Button>
          {!customizing && (
            <Button type="button" variant="outline" onClick={() => setCustomizing(true)}>
              {t('customize_service_order_pattern')}
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}
