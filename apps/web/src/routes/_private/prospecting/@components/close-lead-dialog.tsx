import { SIDES } from '@ethica/contracts';
import { Button } from '@ethica/ui/components/button';
import { useNavigate } from '@tanstack/react-router';
import { FormDialog } from '@/components/form-dialog.js';
import { sideLabel } from '@/components/party-labels.js';
import { t } from '@/lib/helpers/translate.helper.js';
import type { AssistanceItem } from '@/query/prospecting.js';
import { courtType } from '../@utils/assistance-columns.js';

// "Fechar": which side hired the assistant; the service registration opens filled with the process.
export function CloseLeadDialog({ item, onClose }: { item: AssistanceItem; onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <FormDialog title={t('which_side_is_client')} description={t('close_lead_description')} size="sm" onClose={onClose}>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" className="me-auto" onClick={onClose}>
          {t('cancel')}
        </Button>
        {SIDES.map((side) => (
          <Button
            key={side}
            type="button"
            onClick={() => navigate({ to: '/expert-cases/add', search: { lead: item.processNumber, client: side } })}
          >
            {sideLabel(side, courtType(item.court))}
          </Button>
        ))}
      </div>
    </FormDialog>
  );
}
