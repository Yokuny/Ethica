import { AREA_KINDS, BRAZILIAN_STATES, SPECIALTIES, type Specialty } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { Form, FormField, FormItem, FormLabel, FormMessage } from '@fielddesk/ui/components/form';
import { ItemDescription } from '@fielddesk/ui/components/item';
import { useWatch } from 'react-hook-form';
import { Checkbox } from '@/components/checkbox.js';
import { FormDialog } from '@/components/form-dialog.js';
import { NumberField, SelectField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { ProspectAreaRecord } from '@/query/prospecting.js';
import { AREA_KIND_LABELS } from '../@consts/area-kinds.js';
import { DEFAULT_RADIUS_KM, useAreaForm } from '../@hooks/use-area-form.js';
import { DistrictCitiesPicker } from './district-cities-picker.js';
import { MunicipalityPicker } from './municipality-picker.js';

export function AreaForm({ area, onClose }: { area?: ProspectAreaRecord; onClose: () => void }) {
  const { form, onSubmit, isPending, errorMessage } = useAreaForm({ area, onDone: onClose });
  const { control } = form;
  const [kind, state] = useWatch({ control, name: ['kind', 'state'] });

  return (
    <FormDialog title={t(area ? 'edit_area' : 'new_area')} onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <SelectField
            control={control}
            name="kind"
            label={t('type')}
            placeholder={t('type')}
            items={AREA_KINDS.map((value) => ({ value, label: t(AREA_KIND_LABELS[value]) }))}
          />
          {kind === 'radius' ? (
            <>
              <FormField
                control={control}
                name="ibgeCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('city')}</FormLabel>
                    <MunicipalityPicker
                      states={BRAZILIAN_STATES}
                      value={
                        area?.kind === 'radius'
                          ? { ibgeCode: area.ibgeCode, name: area.city, state: area.state }
                          : undefined
                      }
                      onChange={(municipality) => field.onChange(municipality?.ibgeCode)}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <NumberField
                control={control}
                name="radiusKm"
                label={t('radius_km')}
                placeholder={String(DEFAULT_RADIUS_KM)}
                min={10}
                step={10}
              />
            </>
          ) : (
            <SelectField
              control={control}
              name="state"
              label={t('state')}
              placeholder={t('state')}
              items={BRAZILIAN_STATES.map((value) => ({ value, label: value }))}
              onValueChange={() => form.setValue('ibgeCodes', [])}
            />
          )}
          {kind === 'cities' && state && (
            <FormField
              control={control}
              name="ibgeCodes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('cities_with_district')}</FormLabel>
                  <DistrictCitiesPicker
                    state={state}
                    saved={area?.kind === 'cities' && area.state === state ? area.cities : []}
                    value={field.value}
                    onChange={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={control}
            name="specialties"
            render={({ field }) => (
              <FormItem>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FormLabel>{t('specialties')}</FormLabel>
                  <div className="flex justify-end gap-2">
                    <ItemDescription
                      render={<button type="button" onClick={() => field.onChange([...SPECIALTIES])} />}
                      className="hover:text-foreground"
                    >
                      {t('select_all')}
                    </ItemDescription>
                    <ItemDescription>·</ItemDescription>
                    <ItemDescription
                      render={<button type="button" onClick={() => field.onChange([])} />}
                      className="hover:text-foreground"
                    >
                      {t('clear_selection')}
                    </ItemDescription>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SPECIALTIES.map((specialty) => (
                    <Checkbox
                      key={specialty}
                      label={t(specialty)}
                      checked={field.value.includes(specialty)}
                      onCheckedChange={(checked) =>
                        field.onChange(
                          checked
                            ? SPECIALTIES.filter((item) => item === specialty || field.value.includes(item))
                            : field.value.filter((item: Specialty) => item !== specialty),
                        )
                      }
                    />
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          {errorMessage && (
            <ItemDescription role="alert" className="text-destructive line-clamp-none">
              {errorMessage}
            </ItemDescription>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
