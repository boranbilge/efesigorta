export type PolicyOcrFields = {
  policyNo?: string;
  insured?: string;
  identityNo?: string;
  branch?: string;
  company?: string;
  plate?: string;
  premium?: string;
  netPremium?: string;
  issueDate?: string;
  startDate?: string;
  endDate?: string;
  sigortaEttiren?: string;
  uavt?: string;
  motorNo?: string;
  sasiNo?: string;
  coverageSummary?: string;
  paymentType?: string;
  installmentCount?: string;
};

export type PolicyOcrResult = {
  fields: PolicyOcrFields;
  confidence: number;
  rawText?: string;
  warnings: string[];
  source: "claude" | "gemini" | "openai" | "pdf_text" | "filename" | "fallback";
};

export const POLICY_BRANCHES = [
  "kasko",
  "trafik",
  "kisa_trafik",
  "imm",
  "dask",
  "konut",
  "isyeri",
  "tss",
  "oss",
  "ferdi_kaza",
  "seyahat_saglik",
  "nakliyat",
  "sorumluluk",
  "hayat",
  "bes",
  "evcil_hayvan",
  "yat",
];

const BRANCH_LABELS: Record<string, string> = {
  kasko: "Kasko",
  trafik: "Trafik",
  kisa_trafik: "Kısa Süreli Trafik",
  imm: "İMM",
  dask: "DASK",
  konut: "Konut",
  isyeri: "İşyeri",
  tss: "Tamamlayıcı Sağlık (TSS)",
  oss: "Özel Sağlık (ÖSS)",
  seyahat_saglik: "Seyahat Sağlık",
  ferdi_kaza: "Ferdi Kaza",
  nakliyat: "Nakliyat",
  sorumluluk: "Sorumluluk",
  hayat: "Hayat",
  bes: "Bireysel Emeklilik (BES)",
  evcil_hayvan: "Evcil Hayvan",
  yat: "Yat Sigortası",
};

const COMPANY_HINTS: Array<[string, string]> = [
  ["AKSIGORTA", "Aksigorta"],
  ["ALLIANZ", "Allianz Sigorta"],
  ["ANADOLU", "Anadolu Sigorta"],
  ["AXA", "AXA Sigorta"],
  ["BEREKET", "Bereket Sigorta"],
  ["DOĞA", "Doğa Sigorta"],
  ["DOGA", "Doğa Sigorta"],
  ["ETHICA", "Ethica Sigorta"],
  ["HDI", "HDI Sigorta"],
  ["MAPFRE", "Mapfre Sigorta"],
  ["NEOVA", "Neova Sigorta"],
  ["QUICK", "Quick Sigorta"],
  ["RAY", "Ray Sigorta"],
  ["SOMPO", "Sompo Sigorta"],
  ["TURKIYE", "Türkiye Sigorta"],
  ["TÜRKİYE", "Türkiye Sigorta"],
];

export function getPolicyBranchLabel(value?: string) {
  if (!value) return "";
  return BRANCH_LABELS[value] || value;
}

export function policyBranchToKey(value?: string) {
  const normalized = normalizeText(value || "");
  if (!normalized) return "";
  const direct = POLICY_BRANCHES.find((branch) => normalizeText(branch) === normalized);
  if (direct) return direct;
  const byLabel = Object.entries(BRANCH_LABELS).find(([, label]) => normalizeText(label).includes(normalized) || normalized.includes(normalizeText(label)));
  if (byLabel) return byLabel[0];
  if (normalized.includes("zorunlu trafik") || normalized.includes("trafik")) return "trafik";
  if (normalized.includes("kasko")) return "kasko";
  if (normalized.includes("dask")) return "dask";
  if (normalized.includes("tamamlayici saglik") || normalized === "tss") return "tss";
  if (normalized.includes("ozel saglik") || normalized === "oss") return "oss";
  if (normalized.includes("konut")) return "konut";
  if (normalized.includes("isyeri") || normalized.includes("is yeri")) return "isyeri";
  if (normalized.includes("ferdi")) return "ferdi_kaza";
  if (normalized.includes("seyahat")) return "seyahat_saglik";
  return value || "";
}

export function normalizePolicyDate(value?: string) {
  if (!value) return "";
  const trimmed = String(value).trim();
  const iso = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) return `${iso[3].padStart(2, "0")}.${iso[2].padStart(2, "0")}.${iso[1]}`;
  const tr = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (!tr) return trimmed;
  const year = tr[3].length === 2 ? `20${tr[3]}` : tr[3];
  return `${tr[1].padStart(2, "0")}.${tr[2].padStart(2, "0")}.${year}`;
}

export function normalizePolicyPlate(value?: string) {
  if (!value) return "";
  return String(value).toLocaleUpperCase("tr-TR").replace(/[^0-9A-ZÇĞİÖŞÜ]/g, "");
}

export function normalizePolicyMoney(value?: string | number) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number") return value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return String(value).replace(/\s*TL\s*$/i, "").trim();
}

export function parsePolicyOcrHintsFromName(fileName: string): PolicyOcrResult {
  const name = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  const upper = name.toLocaleUpperCase("tr-TR");
  const branch = policyBranchToKey(POLICY_BRANCHES.find((item) => upper.includes(item.replace("_", " ").toLocaleUpperCase("tr-TR"))) || "");
  const company = COMPANY_HINTS.find(([hint]) => upper.includes(hint))?.[1] || "";
  const fields: PolicyOcrFields = {
    identityNo: upper.match(/\b\d{10,11}\b/)?.[0] || "",
    plate: normalizePolicyPlate(upper.match(/\b\d{2}\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,4}\b/)?.[0] || ""),
    policyNo: upper.match(/\b(?:POL|POLICE|POLİÇE|P)-?\s?([A-Z0-9/-]{4,})\b/)?.[1] || upper.match(/\b[A-Z]{1,4}\d{5,}\b/)?.[0] || "",
    premium: upper.match(/(?:PRIM|PRİM|PREMIUM)\s?(\d+(?:[.,]\d{2})?)/)?.[1] || "",
    branch,
    company,
  };
  return normalizePolicyOcrResult({ fields, confidence: Object.values(fields).filter(Boolean).length ? 48 : 20, warnings: ["Belge içeriği okunamadı; dosya adından sınırlı tahmin yapıldı."], source: "filename" });
}

export function parsePolicyOcrText(text: string): PolicyOcrResult {
  const cleanText = compactText(text);
  const fields: PolicyOcrFields = {
    policyNo: findAfterLabel(cleanText, [
      "Poliçe No",
      "Police No",
      "Poliçe Numarası",
      "Police Numarasi",
      "Sözleşme No",
      "Sozlesme No",
    ]) || findPolicyNumber(cleanText),
    insured: findAfterLabel(cleanText, ["Sigortalı", "Sigortali", "Müşteri Adı", "Musteri Adi", "Adı Soyadı", "Adi Soyadi"]),
    sigortaEttiren: findAfterLabel(cleanText, ["Sigorta Ettiren", "Ettiren"]),
    identityNo: findAfterLabel(cleanText, ["TC Kimlik No", "TCKN", "VKN", "Vergi No", "Müşteri No", "Musteri No"]) || cleanText.match(/\b\d{10,11}\b/)?.[0] || "",
    branch: findBranch(cleanText),
    company: findCompany(cleanText),
    plate: normalizePolicyPlate(findAfterLabel(cleanText, ["Plaka", "Araç Plaka", "Arac Plaka"]) || cleanText.match(/\b\d{2}\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,4}\b/)?.[0] || ""),
    premium: findMoneyAfterLabel(cleanText, ["Brüt Prim", "Brut Prim", "Toplam Prim", "Prim Tutarı", "Prim Tutari", "Ödenecek Prim", "Odenecek Prim"]),
    netPremium: findMoneyAfterLabel(cleanText, ["Net Prim", "Net Tutar"]),
    issueDate: findDateAfterLabel(cleanText, ["Tanzim Tarihi", "Düzenleme Tarihi", "Duzenleme Tarihi"]),
    startDate: findDateAfterLabel(cleanText, ["Başlangıç Tarihi", "Baslangic Tarihi", "Vade Başlangıç", "Vade Baslangic", "Sigorta Başlangıç"]),
    endDate: findDateAfterLabel(cleanText, ["Bitiş Tarihi", "Bitis Tarihi", "Vade Bitiş", "Vade Bitis", "Sigorta Bitiş"]),
    uavt: findAfterLabel(cleanText, ["UAVT", "Adres Kodu", "DASK Adres Kodu"])?.replace(/\D/g, ""),
    motorNo: findAfterLabel(cleanText, ["Motor No", "Motor Numarası", "Motor Numarasi"]),
    sasiNo: findAfterLabel(cleanText, ["Şasi No", "Sasi No", "Şasi Numarası", "Sasi Numarasi"]),
    coverageSummary: findCoverageSummary(cleanText),
  };
  const filledCount = Object.entries(fields).filter(([, value]) => Boolean(value)).length;
  const requiredCount = [fields.policyNo, fields.insured || fields.sigortaEttiren, fields.premium, fields.startDate].filter(Boolean).length;
  const confidence = Math.min(94, 42 + filledCount * 6 + requiredCount * 8);
  return normalizePolicyOcrResult({
    fields,
    confidence,
    rawText: cleanText.slice(0, 12000),
    warnings: requiredCount < 3 ? ["PDF metni okundu ancak bazı zorunlu poliçe alanları eksik olabilir."] : [],
    source: "pdf_text",
  });
}

export function normalizePolicyOcrResult(input: Partial<PolicyOcrResult> & { fields?: PolicyOcrFields }): PolicyOcrResult {
  const fields = input.fields || {};
  const normalized: PolicyOcrFields = {
    ...fields,
    policyNo: clean(fields.policyNo),
    insured: clean(fields.insured),
    identityNo: clean(fields.identityNo)?.replace(/\D/g, ""),
    branch: policyBranchToKey(fields.branch),
    company: clean(fields.company),
    plate: normalizePolicyPlate(fields.plate),
    premium: normalizePolicyMoney(fields.premium),
    netPremium: normalizePolicyMoney(fields.netPremium),
    issueDate: normalizePolicyDate(fields.issueDate),
    startDate: normalizePolicyDate(fields.startDate),
    endDate: normalizePolicyDate(fields.endDate),
    sigortaEttiren: clean(fields.sigortaEttiren || fields.insured),
    uavt: clean(fields.uavt),
    motorNo: clean(fields.motorNo),
    sasiNo: clean(fields.sasiNo),
    coverageSummary: clean(fields.coverageSummary),
    paymentType: clean(fields.paymentType),
    installmentCount: clean(fields.installmentCount),
  };
  return {
    fields: Object.fromEntries(Object.entries(normalized).filter(([, value]) => value)) as PolicyOcrFields,
    confidence: Math.max(0, Math.min(100, Number(input.confidence || 0))),
    rawText: clean(input.rawText),
    warnings: Array.isArray(input.warnings) ? input.warnings.map((item) => String(item)).filter(Boolean) : [],
    source: input.source || "fallback",
  };
}

function clean(value?: string | number) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function compactText(text: string) {
  return text.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

function findAfterLabel(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = escapeRegExp(label);
    const match =
      text.match(new RegExp(`${escaped}\\s*[:：]?\\s*([^\\n]{2,80})`, "i")) ||
      text.match(new RegExp(`${escaped}\\s*\\n\\s*([^\\n]{2,80})`, "i"));
    const value = match?.[1]?.replace(/\s{2,}.*/, "").trim();
    if (value && !looksLikeLabel(value)) return value;
  }
  return "";
}

function findMoneyAfterLabel(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = escapeRegExp(label);
    const match = text.match(new RegExp(`${escaped}[^\\n\\d]{0,30}([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{2})|[0-9]+(?:[.,][0-9]{2})?)\\s*(?:TL|TRY)?`, "i"));
    if (match?.[1]) return match[1];
  }
  return "";
}

function findDateAfterLabel(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = escapeRegExp(label);
    const match = text.match(new RegExp(`${escaped}[^\\n\\d]{0,30}(\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}|\\d{4}[./-]\\d{1,2}[./-]\\d{1,2})`, "i"));
    if (match?.[1]) return match[1];
  }
  return "";
}

function findPolicyNumber(text: string) {
  return text.match(/\b[A-ZÇĞİÖŞÜ]{0,4}\d{5,}(?:[-/]\d{2,})?\b/i)?.[0] || "";
}

function findBranch(text: string) {
  const normalized = normalizeText(text);
  if (normalized.includes("zorunlu mali sorumluluk") || normalized.includes("trafik")) return "trafik";
  if (normalized.includes("kasko")) return "kasko";
  if (normalized.includes("dask") || normalized.includes("zorunlu deprem")) return "dask";
  if (normalized.includes("tamamlayici saglik")) return "tss";
  if (normalized.includes("ozel saglik")) return "oss";
  if (normalized.includes("konut")) return "konut";
  if (normalized.includes("isyeri") || normalized.includes("is yeri")) return "isyeri";
  if (normalized.includes("seyahat saglik")) return "seyahat_saglik";
  if (normalized.includes("ferdi kaza")) return "ferdi_kaza";
  return "";
}

function findCompany(text: string) {
  const upper = text.toLocaleUpperCase("tr-TR");
  return COMPANY_HINTS.find(([hint]) => upper.includes(hint))?.[1] || findAfterLabel(text, ["Sigorta Şirketi", "Sigorta Sirketi", "Şirket", "Sirket"]);
}

function findCoverageSummary(text: string) {
  const value = findAfterLabel(text, ["Teminatlar", "Teminat Özeti", "Teminat Ozeti", "Klozlar"]);
  return value.slice(0, 240);
}

function looksLikeLabel(value: string) {
  return /^(no|tarih|prim|sigortalı|sigortali|plaka|branş|brans)\b/i.test(value.trim());
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
