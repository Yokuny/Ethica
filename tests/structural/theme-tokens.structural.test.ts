import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// AD-358: no component knows a theme. Color comes only from the semantic tokens of `apps/web/src/theme.css`,
// so `apps/web/src` and `packages/ui/src` carry no Tailwind palette class, no hex color and no `dark:` variant.
const REPO_ROOT = join(import.meta.dirname, '..', '..');
const ROOTS = [join(REPO_ROOT, 'apps', 'web', 'src'), join(REPO_ROOT, 'packages', 'ui', 'src')];

// Colors of an object of the world, not of the interface: they stay fixed in every theme.
const FIXED = [
  'apps/web/src/theme.css', // where the source colors of each theme are declared
  'apps/web/src/components/field-desk-footer.tsx', // white behind the route steps of the footer map, in every theme
  'apps/web/src/components/field-desk-mark.tsx', // white behind the route steps of the sidebar map, in every theme
  'apps/web/src/lib/offline/photo.ts', // stamp burned into the photo
  'apps/web/src/routes/_private/field/@components/navigation-icons.tsx', // brand icons of the map apps
  'apps/web/src/routes/_private/field/inspections/details/@components/signature-dialog.tsx', // ink on paper
  'apps/web/src/routes/_public/billing/payment/$paymentId/index.tsx', // white behind the Pix QR code
  'packages/ui/src/components/chart.tsx', // selectors of the colors recharts writes
  'packages/ui/src/components/dialog.tsx', // black veil
  'packages/ui/src/components/sheet.tsx', // black veil
];

const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|shadow|divide|caret|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d+)?\b/;
const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/;
const DARK_VARIANT = /\bdark:/;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(entry) && !/\.test\.tsx?$/.test(entry) && entry !== 'routeTree.gen.ts' ? [full] : [];
  });

describe('theme tokens (AD-358)', () => {
  it('keeps fixed colors and the dark: variant out of the components', () => {
    const offenders = ROOTS.flatMap(sourceFiles)
      .map((file) => relative(REPO_ROOT, file))
      .filter((file) => !FIXED.includes(file))
      .flatMap((file) =>
        readFileSync(join(REPO_ROOT, file), 'utf8')
          .split('\n')
          .flatMap((line, index) =>
            PALETTE.test(line) || HEX.test(line) || DARK_VARIANT.test(line)
              ? [`${file}:${index + 1}: ${line.trim()}`]
              : [],
          ),
      );
    expect(offenders).toEqual([]);
  });
});
