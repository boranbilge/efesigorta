import { BRAND } from "@/config/brand";

/**
 * Başlangıç verisi (marka bilgileri: src/config/brand.ts).
 * Müşteriye teslim edilen panel boş açılır; kayıtları kullanıcı panelden ekler.
 */

const AGENCY_SETTINGS = {
  agencyName: BRAND.agencyName,
  levhaNo: "",
  vergiNo: "",
  vergiDairesi: "",
  agencyPhone: "",
  agencyEmail: BRAND.email,
  agencyAddress: "",
};

export const initialDemoData = {
  customers: [],
  policies: [],
  policy_activity: [],
  vehicles: [],
  proposals: [],
  proposal_activity: [],
  claims: [],
  claim_activity: [],
  claim_documents: [],
  collections: [],
  company_commission_rates: [],
  company_commission_settlements: [],
  transactions: [],
  mailOrders: [],
  tasks: [],
  calendar_notes: [],
  life_policies: [],
  customer_debts: [],
  debt_payments: [],
  sales_reps: [],
  system_users: [],
  login_logs: [],
  customer_consents: [],
  anonymization_requests: [],
  notification_templates: [],
  notification_jobs: [],
  notification_logs: [],
  document_exports: [],
  acceptance_runs: [],
  ocr_documents: [],
  ocr_extractions: [],
  ocr_review_queue: [],
  portal_users: [],
  portal_requests: [],
  portal_documents: [],
  portal_push_tokens: [],
  sub_agencies: [],
  sub_agency_users: [],
  sub_agency_proposals: [],
  sub_agency_settlements: [],
  settings_companies: [],
  policy_types: [],
  vehicle_groups: [],
  partners: [],
  endorsements: [],
  call_logs: [],
  customer_contacts: [],
  customer_activity: [],
  customer_documents: [],
  customer_notes: [],
  rep_payments: [],
  audit_logs: [],
  agency_settings: AGENCY_SETTINGS,
} as const;

export type DemoCollections = keyof typeof initialDemoData;

export const PANEL_USER = {
  id: `${BRAND.slug}-owner`,
  uid: `${BRAND.slug}-owner`,
  name: BRAND.ownerName,
  email: BRAND.email,
  role: "Acente Sahibi",
};

/** Giriş formunda ön-dolu e-posta. Gerçek doğrulama .env.local → PANEL_LOGIN_EMAIL ile yapılır. */
export const PANEL_LOGIN_EMAIL = "";
