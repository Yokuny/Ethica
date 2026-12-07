import { z } from 'zod';

// AD-230: the office pays the Field Desk subscription in Asaas. Each confirmed payment extends the
// office access; `trial` once, the first month without renewal (AD-247).
export const BILLING_PLANS = [
  'trial',
  'monthly',
  'yearly',
  'single_month',
  'automation_monthly',
  'automation_yearly',
  'complete_monthly',
  'complete_yearly',
] as const;
export type BillingPlan = (typeof BILLING_PLANS)[number];

// Yearly = 12 monthly payments with 15% off.
export const BILLING_PLAN_CENTS: Record<BillingPlan, number> = {
  trial: 600,
  monthly: 6000,
  yearly: 61200,
  single_month: 6000,
  automation_monthly: 8000,
  automation_yearly: 81600,
  complete_monthly: 12000,
  complete_yearly: 122400,
};

// Card subscriptions: one live per office (CHK-08). The automation plans are the base plan plus the Automação
// Datajud (AD-275); the complete package adds the Prospecção to them (AD-329): paying one extends the access and its
// modules together.
export const SUBSCRIPTION_PLANS = [
  'monthly',
  'yearly',
  'automation_monthly',
  'automation_yearly',
  'complete_monthly',
  'complete_yearly',
] as const;
export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number];
export const PROSPECTING_PLANS: readonly BillingPlan[] = ['complete_monthly', 'complete_yearly'];
export const AUTOMATION_PLANS: readonly BillingPlan[] = [
  'automation_monthly',
  'automation_yearly',
  ...PROSPECTING_PLANS,
];
export const YEARLY_PLANS: readonly BillingPlan[] = ['yearly', 'automation_yearly', 'complete_yearly'];

// The paid modules (AD-270, AD-329): each one is on while its date is ahead.
export type PlanModule = 'automation' | 'prospecting';
const moduleOn = (until: Date | string | undefined, now: Date): boolean => Boolean(until && new Date(until) > now);
export const hasAutomation = (tenant: { automationUntil?: Date | string }, now = new Date()): boolean =>
  moduleOn(tenant.automationUntil, now);
export const hasProspecting = (tenant: { prospectingUntil?: Date | string }, now = new Date()): boolean =>
  moduleOn(tenant.prospectingUntil, now);

// Days of access after the paid period of every plan, the trial included (AD-231).
export const BILLING_GRACE_DAYS = 5;

export const billingPaySchema = z.object({ plan: z.enum(BILLING_PLANS) }).strict();
export type BillingPay = z.infer<typeof billingPaySchema>;

// AD-251: PIX and boleto are paid on the Field Desk screen; the card (credit or debit) on the Asaas invoice. The
// charge just created serves any of them: the web opens `url` for the card, its own screen for PIX and boleto.
export type BillingCharge = { paymentId: string; url: string };

export const billingPaymentQuerySchema = z.object({ method: z.enum(['pix', 'boleto']) }).strict();
export type BillingPaymentQuery = z.infer<typeof billingPaymentQuerySchema>;

// The PIX or boleto screen: only the part of the method asked for.
export type BillingPaymentView = {
  id: string;
  valueCents: number;
  dueDate: string;
  paid: boolean;
  pix?: { image: string; code: string; expiresAt: string };
  boleto?: { line: string; pdfUrl: string };
};

// `firstPayment`: the office never paid (new sign-up). `canPay`: only the admin pays.
export type BillingView = {
  firstPayment: boolean;
  trialAvailable: boolean;
  canPay: boolean;
  accessUntil?: string;
  automationUntil?: string;
  prospectingUntil?: string;
};
