import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@fielddesk/ui/components/dropdown-menu';
import { useTheme } from 'next-themes';
import { t } from '@/lib/helpers/translate.helper.js';

// The themes (AD-358), by group of the menu. Each name is the class of its block in theme.css and its
// key in the dictionary; this is the only list of themes in the code.
export const THEMES = {
  lights: ['snow', 'stone', 'cream', 'linen', 'sky'],
  darks: ['navy', 'charcoal'],
} as const;

// Theme options of the user menu. "Automatic" follows the device; next-themes saves the choice on the
// device and puts the class on html. The swatch reads the source colors inside the scope of each theme.
export function ThemeOptions() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
      <DropdownMenuRadioItem value="system">{t('automatic')}</DropdownMenuRadioItem>
      {(['lights', 'darks'] as const).map((group) => (
        <DropdownMenuGroup key={group}>
          <DropdownMenuLabel>{t(group)}</DropdownMenuLabel>
          {THEMES[group].map((name) => (
            <DropdownMenuRadioItem key={name} value={name}>
              <span className={`${name} flex gap-0.5`} aria-hidden>
                <span className="size-3 rounded-full border border-border bg-(--theme-main)" />
                <span className="size-3 rounded-full bg-(--theme-support)" />
                <span className="size-3 rounded-full bg-(--theme-accent)" />
              </span>
              {t(name)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuGroup>
      ))}
    </DropdownMenuRadioGroup>
  );
}
