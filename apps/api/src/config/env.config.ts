import { mailIssues } from '@fielddesk/mail';
import { z } from 'zod';

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? value : undefined));

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI é obrigatória'),
  API_PORT: z.string().min(1, 'API_PORT é obrigatória'),
  SESSION_JWT_SECRET: z.string().min(1, 'SESSION_JWT_SECRET é obrigatória'),
  CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN é obrigatória'),
  // `resend` (AD-219) sends over HTTPS — Railway blocks SMTP. MAIL_FROM is the sender for both real providers.
  MAIL_PROVIDER: z.enum(['log', 'nodemailer', 'resend']).default('log'),
  MAIL_FROM: z.string().optional(),
  RESEND_API_KEY: optionalSecret,
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  // Field map geocoding (AD-131): public Nominatim by default.
  GEOCODER_URL: z.string().default('https://nominatim.openstreetmap.org'),
  // Live lookup of a process by its number (SGD-06, AD-304); without the key the lookup answers `court_unavailable`.
  DATAJUD_API_KEY: optionalSecret,
  DATAJUD_BASE_URL: z.string().default('https://api-publica.datajud.cnj.jus.br'),
  GEOCODER_USER_AGENT: z.string().default('FieldDesk/1.0 (gestao de servicos tecnicos)'),
  // PDF (AD-119): system Chromium (Debian `chromium` package in Dockerfile.dev).
  CHROMIUM_PATH: z.string().default('/usr/bin/chromium'),
  // Tenant files (AD-120). Without a bucket, the logo upload answers `storage_not_configured`.
  S3_ENDPOINT: optionalSecret,
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: optionalSecret,
  S3_ACCESS_KEY_ID: optionalSecret,
  S3_SECRET_ACCESS_KEY: optionalSecret,
  // Production (AD-202): role assumed per tenant with the session tag tenantId. Empty in dev (RustFS has no STS).
  S3_ROLE_ARN: optionalSecret,
  // Office subscription (AD-230). Sandbox: https://api-sandbox.asaas.com/v3. Without the key, paying
  // answers `billing_not_configured`; without the token, every webhook is refused.
  ASAAS_API_URL: z.string().default('https://api.asaas.com/v3'),
  ASAAS_API_KEY: optionalSecret,
  ASAAS_WEBHOOK_TOKEN: optionalSecret,
  // Where the paid invoice sends the person back (the web URL). Asaas refuses every charge with a
  // return URL until the domain is registered in the account, so it stays empty until then.
  ASAAS_RETURN_URL: optionalSecret,
  // Inbox of the Contact page (AD-249). Without it, sending answers `contact_not_configured`.
  CONTACT_EMAIL: optionalSecret,
  // Administration inbox of the Field Desk: gets the feedback of who is signed in (AD-356). Without it, sending
  // answers `contact_not_configured`.
  ADMIN_EMAIL: optionalSecret,
  // Push (AVS-03): the public VAPID key goes to the browser; the private one is the worker's. Empty = no push.
  VAPID_PUBLIC_KEY: optionalSecret,
  // Google Calendar link (GAG-01): OAuth client and the key that encrypts the credential (32 bytes in base64, the same
  // in the worker). Without the three, the link answers `available: false`.
  GOOGLE_CLIENT_ID: optionalSecret,
  GOOGLE_CLIENT_SECRET: optionalSecret,
  SECRET_ENC_KEY: optionalSecret,
});

export type Env = z.infer<typeof envSchema>;

// safeParse (not parse): controls the failure message to NAME the missing
// variable instead of exposing the raw Zod error.
// PORT (injected by Railway, AD-153) wins over API_PORT, whatever start command runs the API.
export const parseEnv = (source: NodeJS.ProcessEnv): Env => {
  const result = envSchema.safeParse({ ...source, API_PORT: source.PORT ?? source.API_PORT });
  const missing = result.success ? mailIssues(result.data) : result.error.issues.map((issue) => issue.path.join('.'));
  if (!result.success || missing.length > 0) {
    throw new Error(`Variável(is) de ambiente ausente(s) ou inválida(s): ${missing.join(', ')}`);
  }
  return result.data;
};

// Validated when the module is imported — a failure here brings the boot down before any
// traffic is accepted.
export const env = parseEnv(process.env);
