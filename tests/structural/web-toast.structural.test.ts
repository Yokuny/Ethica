import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// AD-357: every toast of the web goes through `lib/helpers/toast.helper.ts`, the single place that offers "Enviar
// erro" on a system failure. A screen that imports `toast` from `sonner` would show the failure without the button.
const WEB_SRC = join(import.meta.dirname, '..', '..', 'apps', 'web', 'src');
const OWNER = join('lib', 'helpers', 'toast.helper.ts');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [full] : [];
  });

describe('toast of the web (AD-357)', () => {
  it('only toast.helper.ts imports from sonner', () => {
    const offenders = sourceFiles(WEB_SRC)
      .filter((file) => relative(WEB_SRC, file) !== OWNER && /from 'sonner'/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(WEB_SRC, file));
    expect(offenders).toEqual([]);
  });

  it('self-check: the helper itself is what the pattern catches', () => {
    expect(readFileSync(join(WEB_SRC, OWNER), 'utf8')).toMatch(/from 'sonner'/);
  });
});
