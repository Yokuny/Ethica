import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// AD-354 / AD-357: every signed-in page offers "Reportar um problema" and "Sugerir melhoria". The page header
// (`CardHeader` of page-card.tsx) mounts the "…" menu with the two items by itself, so the rule holds as long as
// (a) every page of `routes/_private` mounts `CardHeader` and (b) no page builds its own menu (`PageMenu`).
const REPO_ROOT = join(import.meta.dirname, '..', '..');
const WEB_SRC = join(REPO_ROOT, 'apps', 'web', 'src');
const PAGE_MENU_OWNER = join('components', 'page-card.tsx');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [full] : [];
  });

// The header may live in a local component the route imports (`./@components/x.js`), as in the invite form.
const mountsCardHeader = (file: string): boolean => {
  const content = readFileSync(file, 'utf8');
  if (content.includes('<CardHeader')) return true;
  return [...content.matchAll(/from '(\.[^']*@components\/[^']+)\.js'/g)].some(([, path]) =>
    readFileSync(join(dirname(file), `${path}.tsx`), 'utf8').includes('<CardHeader'),
  );
};

// A page is a route file with a component that is not only a layout around the child routes (`<Outlet`).
const pagesWithoutHeader = (src: string): string[] =>
  sourceFiles(join(src, 'routes', '_private'))
    .filter((file) => /\/(index|route)\.tsx$/.test(file) && !file.includes('/@'))
    .filter((file) => {
      const content = readFileSync(file, 'utf8');
      const layoutOnly = content.includes('<Outlet') && !content.includes('<Card');
      return /\bcomponent:/.test(content) && !layoutOnly && !mountsCardHeader(file);
    })
    .map((file) => relative(src, file));

const ownPageMenus = (src: string): string[] =>
  sourceFiles(src)
    .filter((file) => relative(src, file) !== PAGE_MENU_OWNER && readFileSync(file, 'utf8').includes('page-menu.js'))
    .map((file) => relative(src, file));

describe('feedback on every signed-in page (AD-354, AD-357)', () => {
  it('self-check: catches a page without the header and a page with its own menu', () => {
    const src = mkdtempSync(join(tmpdir(), 'private-pages-'));
    const page = (path: string, content: string) => {
      mkdirSync(dirname(join(src, path)), { recursive: true });
      writeFileSync(join(src, path), content);
    };
    try {
      page('components/page-card.tsx', "import { PageMenu } from '@/components/page-menu.js';\n");
      page('routes/_private/route.tsx', 'export const Route = { component: () => <Outlet /> };\n');
      page('routes/_private/ok/index.tsx', 'export const Route = { component: () => <CardHeader /> };\n');
      page(
        'routes/_private/inner/index.tsx',
        "import { Form } from './@components/form.js';\nexport const Route = { component: Form };\n",
      );
      page('routes/_private/inner/@components/form.tsx', 'export const Form = () => <CardHeader />;\n');
      page('routes/_private/bare/index.tsx', 'export const Route = { component: () => <div /> };\n');
      page(
        'routes/_private/own/index.tsx',
        "import { PageMenu } from '@/components/page-menu.js';\nexport const Route = { component: () => <CardHeader /> };\n",
      );

      expect(pagesWithoutHeader(src)).toEqual([join('routes', '_private', 'bare', 'index.tsx')]);
      expect(ownPageMenus(src)).toEqual([join('routes', '_private', 'own', 'index.tsx')]);
    } finally {
      rmSync(src, { recursive: true });
    }
  });

  it('every page of routes/_private mounts the page header, which brings the two feedback items', () => {
    expect(pagesWithoutHeader(WEB_SRC)).toEqual([]);
  });

  it('only the page header mounts the "…" menu — a page passes its items through `menu`', () => {
    expect(ownPageMenus(WEB_SRC)).toEqual([]);
  });

  it('the page header mounts the menu under /_private and the menu always has the two items', () => {
    const header = readFileSync(join(WEB_SRC, PAGE_MENU_OWNER), 'utf8');
    const menu = readFileSync(join(WEB_SRC, 'components', 'page-menu.tsx'), 'utf8');
    expect(header).toMatch(/routeId === '\/_private'/);
    expect(header).toContain('<PageMenu>{menu}</PageMenu>');
    expect(menu).toContain("t('report_a_problem')");
    expect(menu).toContain("t('suggest_improvement')");
  });
});
