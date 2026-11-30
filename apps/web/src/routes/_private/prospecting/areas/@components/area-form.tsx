import { BRAZILIAN_STATES, SPECIALTIES, type Specialty } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { Form, FormField, FormItem, FormLabel, FormMessage } from '@ethica/ui/components/form';
import { ItemDescription } from '@ethica/ui/components/item';
import { useWatch } from 'react-hook-form';
import { Checkbox } from '@/components/checkbox.js';
import { FormDialog } from '@/components/form-dialog.js';
import { NumberField } from '@/components/form-fields.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { ProspectAreaRecord } from '@/query/prospecting.js';
import { DEFAULT_RADIUS_KM, useAreaForm } from '../@hooks/use-area-form.js';
import { MunicipalityPicker } from './municipality-picker.js';

export function AreaForm({ area, onClose }: { area?: ProspectAreaRecord; onClose: () => void }) {
  const { form, onSubmit, isPending, errorMessage } = useAreaForm({ area, onDone: onClose });
  const { control } = form;
  const specialties = useWatch({ control, name: 'specialties' });

  return (
    <FormDialog title={t(area ? 'edit_area' : 'new_area')} onClose={onClose}>
      <Form {...form}>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <FormField
            control={control}
            name="ibgeCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('city')}</FormLabel>
                <MunicipalityPicker
                  states={BRAZILIAN_STATES}
                  value={area && { ibgeCode: area.ibgeCode, name: area.city, state: area.state }}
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
          <FormField
            control={control}
            name="specialties"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('specialties')}</FormLabel>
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
                {!specialties.length && (
                  <ItemDescription role="alert" className="text-destructive line-clamp-none">
                    {t('choose_at_least_one_specialty')}
                  </ItemDescription>
                )}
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
            <Button type="submit" disabled={isPending || !specialties.length}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Form>
    </FormDialog>
  );
}
