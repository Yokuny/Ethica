// Every ApiResponse `message` is a translation KEY, never ready-made text:
// the back-end only picks the key, the front-end (apps/web, `t()` from
// translate.helper.ts) translates it. This list is the contract between the two
// sides — `respObj`/`badRespObj`/`CustomError` only accept `ApiMessageKey`, and the
// web guard test (translate.helper.unit.test.ts) catches any key
// from here missing in the dictionary. Same key rules as apps/web/CLAUDE.md
// ("Tradução"): flat snake_case, names the text (never the screen/entity),
// reuses a generic one before creating a new one. Technical detail (invalid
// field, id, name) never goes in the key — it goes in the server log.
export const API_MESSAGE_KEYS = [
  // Generic
  'not_found',
  'already_exists',
  'request_conflict',
  'invalid_data',
  'invalid_filters',
  'search_unavailable',
  'load_error',
  'internal_error',
  'too_many_attempts',
  'created_successfully',
  'removed_successfully',
  // Authentication and access
  'invalid_session',
  'invalid_access',
  'no_permission',
  'company_link_required',
  'tenant_suspended',
  'admin_has_all_permissions',
  'own_account_locked',
  'signed_in_successfully',
  'signed_out_successfully',
  'access_key_sent',
  'invalid_access_key',
  'invalid_passkey',
  'document_already_registered',
  'email_send_failed',
  // Subscription (AD-230)
  'trial_unavailable',
  'billing_not_configured',
  'billing_unavailable',
  'pix_unavailable',
  // Contact page (AD-249)
  'contact_not_configured',
  // Convites e links
  'invalid_link',
  'expired_link',
  'used_link',
  'email_already_registered',
  'pending_invite_exists',
  'invite_email_failed',
  // Cases
  'expert_case_already_registered',
  'service_order_taken',
  'invalid_service_type',
  'invalid_notification_status',
  'automation_required',
  'prospecting_required',
  'suggestion_outdated',
  // Live lookup in court (SGD-06)
  'court_process_not_found',
  'court_unavailable',
  'invalid_contracting_party',
  'party_not_found',
  'municipality_not_found',
  // Case import (AD-114, AD-115, AD-118): file, CSV row and PDF warnings
  'unsupported_file_type',
  'file_too_large',
  'attachment_limit_reached',
  'pdf_without_text',
  'csv_empty',
  'csv_invalid_header',
  'csv_missing_process_number',
  'csv_missing_subject',
  'csv_too_many_rows',
  'invalid_process_number',
  'invalid_date',
  'invalid_field',
  'missing_required_field',
  'unsupported_court',
  'multiple_process_numbers',
  // Office files (AD-120)
  'storage_not_configured',
  'storage_quota_exceeded',
  // Direct upload to the bucket (AD-334)
  'upload_not_received',
  'upload_mismatch',
  // Laudos (AD-126)
  'standard_template_read_only',
  'report_template_type_mismatch',
  'report_completed',
  'report_needs_section',
  'report_unresolved_variables',
  // Campo e vistorias (AD-128 a AD-131)
  'inspection_conflict',
  'media_limit_reached',
  'inspection_requires_case',
  'no_recipients',
  'geocoding_unavailable',
  'notice_sent',
  // Google Calendar link (GAG-01)
  'calendar_link_not_configured',
  'calendar_link_state_invalid',
  'calendar_link_failed',
  // Financeiro (AD-111)
  'parcel_exceeds_balance',
  'fee_cannot_be_removed',
  'fee_status_comes_from_parcels',
  'amount_below_received',
] as const;

export type ApiMessageKey = (typeof API_MESSAGE_KEYS)[number];

const apiMessageKeySet: ReadonlySet<string> = new Set(API_MESSAGE_KEYS);

export const isApiMessageKey = (value: unknown): value is ApiMessageKey =>
  typeof value === 'string' && apiMessageKeySet.has(value);
