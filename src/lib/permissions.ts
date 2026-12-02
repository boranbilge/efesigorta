// Role tabanlı route erişim kontrolü.
// Acente Sahibi her şeyi görür. Diğer roller görev kapsamına göre kısıtlanır.

export type RolePerms = {
  routes: string[];      // izinli paneller (prefix eşleşmesi)
  allAccess?: boolean;   // true ise tüm sayfalar açık
};

export type PermissionResource =
  | "customer"
  | "policy"
  | "proposal"
  | "claim"
  | "finance"
  | "settlement"
  | "task"
  | "company"
  | "settings"
  | "report"
  | "performance"
  | "subAgency"
  | "portal";

export type PermissionAction =
  | "read"
  | "create"
  | "update"
  | "delete"
  | "close"
  | "pay"
  | "export"
  | "manage";

export type SensitiveField = "identity" | "contact" | "financial";

type ResourceActionMap = Partial<Record<PermissionResource, PermissionAction[]>>;

const SALES_AND_OPS = [
  "/panel",
  "/panel/crm",
  "/panel/policies",
  "/panel/renewals",
  "/panel/vehicles",
  "/panel/fleet",
  "/panel/proposals",
  "/panel/cross-sell",
  "/panel/hayat-bes",
  "/panel/agenda",
  "/panel/notifications",
  "/panel/ocr",
];

const ROLE_PERMISSIONS: Record<string, RolePerms> = {
  "Acente Sahibi": { routes: [], allAccess: true },
  "Yönetici": { routes: [], allAccess: true },
  "Satış Temsilcisi": {
    routes: SALES_AND_OPS,
  },
  "Personel": {
    routes: [...SALES_AND_OPS, "/panel/claims"],
  },
  "Tali Acente": {
    routes: ["/panel", "/panel/policies", "/panel/agenda"],
  },
  "Muhasebe": {
    routes: [
      "/panel",
      "/panel/finance",
      "/panel/debts",
      "/panel/mutabakat",
      "/panel/reports",
      "/panel/agenda",
      "/panel/notifications",
    ],
  },
  // Custom-claim rolleri (İngilizce) — onboarding/setTenantClaims bunları üretebilir.
  // Türkçe karşılıklarıyla aynı yetkiye eşlenir ki rol şeması karışsa bile döngü olmasın.
  owner: { routes: [], allAccess: true },
  admin: { routes: [], allAccess: true },
  staff: { routes: [...SALES_AND_OPS, "/panel/claims"] },
  sub_agent: { routes: ["/panel", "/panel/policies", "/panel/agenda"] },
  viewer: { routes: SALES_AND_OPS },
};

const ALL_RESOURCES: PermissionResource[] = [
  "customer",
  "policy",
  "proposal",
  "claim",
  "finance",
  "settlement",
  "task",
  "company",
  "settings",
  "report",
  "performance",
  "subAgency",
  "portal",
];

const ALL_ACTIONS: PermissionAction[] = ["read", "create", "update", "delete", "close", "pay", "export", "manage"];
const READ_ONLY: PermissionAction[] = ["read", "export"];
const OPS_ACTIONS: PermissionAction[] = ["read", "create", "update", "export"];
const FINANCE_ACTIONS: PermissionAction[] = ["read", "create", "update", "pay", "close", "export"];

const ROLE_ACTIONS: Record<string, { allAccess?: boolean; resources?: ResourceActionMap }> = {
  "Acente Sahibi": { allAccess: true },
  "Yönetici": { allAccess: true },
  owner: { allAccess: true },
  admin: { allAccess: true },
  "Satış Temsilcisi": {
    resources: {
      customer: OPS_ACTIONS,
      policy: OPS_ACTIONS,
      proposal: [...OPS_ACTIONS, "close"],
      task: OPS_ACTIONS,
      report: ["read"],
    },
  },
  Personel: {
    resources: {
      customer: OPS_ACTIONS,
      policy: OPS_ACTIONS,
      proposal: [...OPS_ACTIONS, "close"],
      claim: OPS_ACTIONS,
      task: OPS_ACTIONS,
      report: ["read"],
    },
  },
  "Tali Acente": {
    resources: {
      policy: ["read"],
      task: ["read"],
    },
  },
  Muhasebe: {
    resources: {
      finance: FINANCE_ACTIONS,
      settlement: FINANCE_ACTIONS,
      report: ["read", "export"],
      task: OPS_ACTIONS,
    },
  },
  staff: {
    resources: {
      customer: OPS_ACTIONS,
      policy: OPS_ACTIONS,
      proposal: [...OPS_ACTIONS, "close"],
      claim: OPS_ACTIONS,
      task: OPS_ACTIONS,
      report: ["read"],
    },
  },
  sub_agent: {
    resources: {
      policy: ["read"],
      task: ["read"],
    },
  },
  viewer: {
    resources: Object.fromEntries(ALL_RESOURCES.map((resource) => [resource, READ_ONLY])) as ResourceActionMap,
  },
};

export function getRolePerms(role: string | undefined | null): RolePerms {
  if (!role) return { routes: [], allAccess: false };
  return ROLE_PERMISSIONS[role] || { routes: [], allAccess: false };
}

export function canAccessRoute(role: string | undefined | null, href: string): boolean {
  const perms = getRolePerms(role);
  if (perms.allAccess) return true;
  return perms.routes.some((r) => {
    if (href === r) return true;
    if (r === "/panel") return false;
    return href.startsWith(r + "/");
  });
}

export function canPerformAction(
  role: string | undefined | null,
  resource: PermissionResource,
  action: PermissionAction,
): boolean {
  if (!role) return false;
  const perms = ROLE_ACTIONS[role];
  if (!perms) return false;
  if (perms.allAccess) return true;
  const allowedActions = perms.resources?.[resource] || [];
  return allowedActions.includes(action);
}

export function roleCanRead(role: string | undefined | null, resource: PermissionResource): boolean {
  return canPerformAction(role, resource, "read");
}

export function listRoleCapabilities(role: string | undefined | null): ResourceActionMap {
  if (!role) return {};
  const perms = ROLE_ACTIONS[role];
  if (!perms) return {};
  if (perms.allAccess) {
    return Object.fromEntries(ALL_RESOURCES.map((resource) => [resource, ALL_ACTIONS])) as ResourceActionMap;
  }
  return perms.resources || {};
}

// Settings > Kullanıcılar ekranında atanabilen roller (tek kaynak).
export const ASSIGNABLE_ROLES: Array<{ value: string; label: string; description: string }> = [
  { value: "Acente Sahibi", label: "Acente Sahibi (Admin)", description: "Tüm modüllere tam erişim ve yönetim." },
  { value: "Yönetici", label: "Yönetici", description: "Tüm modüllere tam erişim (sahip ile aynı)." },
  { value: "Satış Temsilcisi", label: "Satış Temsilcisi", description: "CRM, poliçe, teklif, yenileme, araç/filo, ajanda, bildirim, OCR." },
  { value: "Personel", label: "Personel", description: "Satış temsilcisi alanları + hasar takibi." },
  { value: "Muhasebe", label: "Muhasebe", description: "Tahsilat & finans, borç, mutabakat, raporlar, ajanda, bildirim." },
  { value: "Tali Acente", label: "Tali Acente", description: "Sınırlı: özet, poliçe (okuma) ve ajanda." },
];

const ROUTE_LABELS: Record<string, string> = {
  "/panel": "Özet",
  "/panel/crm": "CRM",
  "/panel/policies": "Poliçeler",
  "/panel/renewals": "Yenileme",
  "/panel/proposals": "Teklifler",
  "/panel/cross-sell": "AI Çapraz Satış",
  "/panel/vehicles": "Araçlar",
  "/panel/fleet": "Filo",
  "/panel/hayat-bes": "Hayat & BES",
  "/panel/claims": "Hasar",
  "/panel/finance": "Finans",
  "/panel/debts": "Borç",
  "/panel/mutabakat": "Mutabakat",
  "/panel/performance": "Performans",
  "/panel/reports": "Raporlar",
  "/panel/notifications": "Bildirim",
  "/panel/ocr": "OCR",
  "/panel/agenda": "Ajanda",
};

/** Bir rolün eriştiği panel alanlarını okunaklı liste olarak döndürür. */
export function describeRoleAccess(role: string | undefined | null): string {
  const perms = getRolePerms(role);
  if (perms.allAccess) return "Tüm modüller";
  if (!perms.routes.length) return "Erişim yok";
  const labels = perms.routes.map((r) => ROUTE_LABELS[r]).filter(Boolean);
  return labels.length ? labels.join(", ") : "Sınırlı erişim";
}

export function canViewSensitiveField(
  role: string | undefined | null,
  field: SensitiveField,
): boolean {
  if (!role) return false;
  const perms = ROLE_ACTIONS[role];
  if (perms?.allAccess) return true;

  if (field === "contact") {
    return ["Satış Temsilcisi", "Personel", "staff"].includes(role);
  }
  if (field === "financial") {
    return ["Muhasebe"].includes(role);
  }
  return false;
}

export function maskSensitiveValue(
  value: unknown,
  canView: boolean,
  fallback = "-",
): string {
  const text = value == null ? "" : String(value).trim();
  if (!text) return fallback;
  if (canView) return text;
  return "••••••";
}

export function firstAllowedRoute(role: string | undefined | null): string {
  const perms = getRolePerms(role);
  if (perms.allAccess) return "/panel";
  return perms.routes[0] || "/panel";
}
