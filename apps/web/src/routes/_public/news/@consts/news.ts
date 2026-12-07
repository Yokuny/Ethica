import { t } from '@/lib/helpers/translate.helper.js';

// What changed in the Field Desk, newest first. A delivery the office notices gets a line here
// (date = the day it reached the main branch).
export const NEWS = [
  { date: '2026-11-20', title: t('news_plans_title'), text: t('news_plans_text') },
  { date: '2026-11-20', title: t('news_logistics_title'), text: t('news_logistics_text') },
  { date: '2026-11-20', title: t('news_themes_title'), text: t('news_themes_text') },
  { date: '2026-11-19', title: t('news_tour_title'), text: t('news_tour_text') },
  { date: '2026-11-14', title: t('news_passkey_title'), text: t('news_passkey_text') },
  { date: '2026-11-09', title: t('news_templates_title'), text: t('news_templates_text') },
  { date: '2026-11-03', title: t('news_attach_report_title'), text: t('news_attach_report_text') },
];
