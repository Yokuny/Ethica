import { Toaster } from '@fielddesk/ui/components/sonner';
import { TooltipProvider } from '@fielddesk/ui/components/tooltip';
import { TanStackDevtools } from '@tanstack/react-devtools';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools';
import { RouterProvider } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { ThemeProvider } from 'next-themes';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Geist and Geist Mono are served locally through theme.css.
import './index.css';
import { THEMES } from './components/user-menu.theme.js';
import { queryClient, router } from './router.js';

// PWA (AD-128): the service worker only in the production build; the Vite dev server does not use it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'));
}

// The phone status bar follows the canvas of the theme on html; the color is kept for index.html to apply
// before the first paint on the next visit.
const syncThemeColor = () => {
  const background = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', background);
  try {
    localStorage.setItem('fielddesk-theme-color', background);
  } catch {
    // No storage: the status bar still follows the theme, only the next first paint does not.
  }
};
new MutationObserver(syncThemeColor).observe(document.documentElement, { attributeFilter: ['class'] });
syncThemeColor();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Elemento #root não encontrado.');

// Toaster mounted only once at the root (T11) — toast() from any screen
// (e.g. kanban error, WEB-03) renders here, outside the route tree.
// TanStackDevtools (likewise, mounted only once): removeDevtoolsOnBuild of the
// @tanstack/devtools-vite plugin (vite.config.ts) already strips this from the production
// bundle by itself, without an import.meta.env.DEV guard here.
createRoot(rootElement).render(
  <StrictMode>
    {/* Themes (AD-358): class on html, saved on the device; index.html applies it before the first paint.
        Following the device, next-themes uses the classes `light` and `dark`, which theme.css answers. */}
    <ThemeProvider
      attribute="class"
      themes={[...THEMES.lights, ...THEMES.darks, 'light', 'dark']}
      storageKey="fielddesk-theme"
      // color-scheme comes from the block of each theme in theme.css.
      enableColorScheme={false}
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster />
          <TanStackDevtools
            config={{ hideUntilHover: true }}
            plugins={[
              { name: 'TanStack Query', render: <ReactQueryDevtoolsPanel /> },
              { name: 'TanStack Router', render: <TanStackRouterDevtoolsPanel router={router} /> },
            ]}
          />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
