export type ImportMode = "customers" | "policies";

export type ImportField = {
  field: string;
  label: string;
  aliases: string[];
};

export type ImportRow = Record<string, unknown>;

export type MappedImportRow = Record<string, string> & {
  name: string;
  type: string;
  tcVkn: string;
  phone: string;
  email: string;
  address: string;
  customer: string;
  customerTcVkn: string;
  customerBirthDate: string;
  sourceStatus: string;
  policyNo: string;
  branch: string;
  company: string;
  premium: string;
  netPremium: string;
  commissionRate: string;
  commissionAmount: string;
  startDate: string;
  endDate: string;
  remainingDays: string;
  plaka: string;
  belgeSeri: string;
  uavt: string;
  renewalMonth: string;
  cancellationNote: string;
};

export const CUSTOMER_FIELDS: ImportField[] = [
  { field: "name", label: "Ad Soyad", aliases: ["ad soyad", "müşteri", "musteri", "isim", "unvan", "ad-soyad", "adı"] },
  { field: "type", label: "Tip", aliases: ["tip", "müşteri tipi", "musteri tipi"] },
  { field: "tcVkn", label: "TC/VKN", aliases: ["tc/vkn", "tcvkn", "tc", "vkn", "kimlik", "tckn"] },
  { field: "phone", label: "Telefon", aliases: ["telefon", "gsm", "cep", "tel"] },
  { field: "email", label: "E-posta", aliases: ["e-posta", "eposta", "email", "mail"] },
  { field: "address", label: "Adres", aliases: ["adres"] },
  { field: "customerBirthDate", label: "Doğum Tarihi", aliases: ["doğum", "dogum", "doğum tarihi", "dogum tarihi"] },
];

export const POLICY_FIELDS: ImportField[] = [
  { field: "customer", label: "Müşteri", aliases: ["sigortalı", "sigortali", "müşteri", "musteri", "ad soyad", "isim"] },
  { field: "sourceStatus", label: "Kaynak Durum", aliases: ["durum", "poliçe durumu", "police durumu"] },
  { field: "company", label: "Şirket", aliases: ["şirket", "sirket", "firma", "sigorta şirketi", "sigorta sirketi"] },
  { field: "branch", label: "Ürün/Branş", aliases: ["ürün", "urun", "branş", "brans", "tür", "tur"] },
  { field: "plaka", label: "Plaka", aliases: ["plaka no", "plaka", "plate"] },
  { field: "belgeSeri", label: "Belge Seri", aliases: ["ruhsat", "tescil belge seri no", "belge seri no", "belge seri", "tescil belge seri", "seri no"] },
  { field: "customerBirthDate", label: "Doğum Tarihi", aliases: ["doğum", "dogum", "doğum tarihi", "dogum tarihi"] },
  { field: "uavt", label: "UAVT", aliases: ["uvt", "uavt", "uavt kodu", "adres kodu"] },
  { field: "renewalMonth", label: "Yenileme Ayı", aliases: ["yenileme ayı", "yenileme ayi", "yenileme"] },
  { field: "policyNo", label: "Poliçe No", aliases: ["pol no", "poliçe no", "police no", "policy no", "poliçe", "police"] },
  { field: "customerTcVkn", label: "TC/VKN", aliases: ["sigortalı kimlik", "sigortali kimlik", "tc/vkn", "tcvkn", "tc", "vkn", "kimlik"] },
  { field: "startDate", label: "Başlangıç", aliases: ["baş tar", "başlangıç", "baslangic", "başlangıç tarihi", "tanzim"] },
  { field: "endDate", label: "Bitiş", aliases: ["bit tar", "bitiş", "bitis", "bitiş tarihi", "vade"] },
  { field: "remainingDays", label: "Kalan Gün", aliases: ["kalan gün", "kalan gun", "kalan"] },
  { field: "premium", label: "Brüt Prim", aliases: ["tl brüt", "brüt prim", "brut prim", "tl brüt p", "brüt", "brut"] },
  { field: "netPremium", label: "Net Prim", aliases: ["tl net", "net prim", "net"] },
  { field: "commissionRate", label: "Komisyon Oranı", aliases: ["komisyon oranı", "komisyon orani", "komisyon %", "kom oran"] },
  { field: "commissionAmount", label: "Komisyon Tutarı", aliases: ["komisyon", "tl kom", "komisyon tutar", "kom tutar", "kom"] },
  { field: "cancellationNote", label: "İptal/Not", aliases: ["poliçe iptal", "police iptal", "iptal", "iptal notu"] },
];

const EMPTY_MAPPED_ROW: MappedImportRow = {
  name: "",
  type: "",
  tcVkn: "",
  phone: "",
  email: "",
  address: "",
  customer: "",
  customerTcVkn: "",
  customerBirthDate: "",
  sourceStatus: "",
  policyNo: "",
  branch: "",
  company: "",
  premium: "",
  netPremium: "",
  commissionRate: "",
  commissionAmount: "",
  startDate: "",
  endDate: "",
  remainingDays: "",
  plaka: "",
  belgeSeri: "",
  uavt: "",
  renewalMonth: "",
  cancellationNote: "",
};

export function fieldsForMode(mode: ImportMode) {
  return mode === "customers" ? CUSTOMER_FIELDS : POLICY_FIELDS;
}

export function cleanText(value: unknown) {
  const text = String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^(?:-|–|—|none|null|yok|belirtilmemiş)$/i.test(text) ? "" : text;
}

export function normalizeHeader(value: unknown) {
  return cleanText(value)
    .replace(/[.,:]/g, "")
    .toLocaleLowerCase("tr-TR");
}

export function normalizeKey(value: unknown) {
  return cleanText(value)
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

export function normalizePlate(value: unknown) {
  return cleanText(value).toLocaleUpperCase("tr-TR").replace(/[^0-9A-ZÇĞİÖŞÜ]/g, "");
}

export function extractTc(value: unknown) {
  const digits = cleanText(value).replace(/\D/g, "");
  return digits.length === 10 || digits.length === 11 ? digits : "";
}

const BRANCH_KEYS: Array<[RegExp, string]> = [
  [/dask|deprem/i, "DASK"],
  [/kasko/i, "Kasko"],
  [/trafik/i, "Trafik"],
  [/konut/i, "Konut"],
  [/işyeri|isyeri/i, "İşyeri"],
  [/tamamlay|tss/i, "Tamamlayıcı Sağlık"],
  [/özel sağlık|ozel saglik|öss|oss/i, "Özel Sağlık"],
  [/seyahat/i, "Seyahat Sağlık"],
  [/ferdi kaza/i, "Ferdi Kaza"],
  [/nakliyat|yük/i, "Nakliyat"],
  [/sorumlu/i, "Sorumluluk"],
  [/hayat/i, "Hayat"],
  [/emeklilik|bes/i, "BES"],
  [/sağlık|saglik/i, "Sağlık"],
];

export function parseBranch(value: unknown) {
  const text = cleanText(value);
  const matches = BRANCH_KEYS.filter(([pattern]) => pattern.test(text)).map(([, label]) => label);
  const uniqueMatches = [...new Set(matches)];
  if (uniqueMatches.length > 1) return uniqueMatches.join(" / ");
  if (uniqueMatches.length === 1) return uniqueMatches[0];
  return text.replace(/^\d+\s*-\s*/, "").trim();
}

const COMPANY_ALIASES: Record<string, string> = {
  aksigorta: "Aksigorta",
  aksigortaas: "Aksigorta",
  quick: "Quick Sigorta",
  quicksigorta: "Quick Sigorta",
  quik: "Quick Sigorta",
  quiksigorta: "Quick Sigorta",
  ray: "Ray Sigorta",
  raysigorta: "Ray Sigorta",
  hepiyi: "Hepiyi Sigorta",
  hepiyisigorta: "Hepiyi Sigorta",
  koru: "Koru Sigorta",
  korusigorta: "Koru Sigorta",
};

export function normalizeCompany(value: unknown) {
  const text = cleanText(value);
  return COMPANY_ALIASES[normalizeKey(text)] || text;
}

function validDateParts(day: number, month: number, year: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function formatDateParts(day: number, month: number, year: number) {
  if (!validDateParts(day, month, year)) return "";
  return `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}`;
}

export function normalizeDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatDateParts(value.getUTCDate(), value.getUTCMonth() + 1, value.getUTCFullYear());
  }

  if (typeof value === "number" && Number.isFinite(value) && value > 0 && value < 80000) {
    const date = new Date(Math.round((value - 25569) * 86400000));
    return formatDateParts(date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear());
  }

  const text = cleanText(value);
  if (!text) return "";
  if (/^\d+(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 0 && serial < 80000) {
      const date = new Date(Math.round((serial - 25569) * 86400000));
      return formatDateParts(date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear());
    }
  }

  let match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
  if (match) {
    const shortYear = Number(match[3]);
    const year = shortYear <= 30 ? 2000 + shortYear : 1900 + shortYear;
    return formatDateParts(Number(match[2]), Number(match[1]), year) || text;
  }
  match = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (match) return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3])) || text;
  match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (match) return formatDateParts(Number(match[3]), Number(match[2]), Number(match[1])) || text;
  return text;
}

export function isSingleValidDate(value: unknown) {
  return /^\d{2}\.\d{2}\.\d{4}$/.test(normalizeDate(value));
}

export function isSuspiciousBirthDate(value: unknown) {
  const normalized = normalizeDate(value);
  const match = normalized.match(/^\d{2}\.\d{2}\.(\d{4})$/);
  if (!normalized) return false;
  if (!match) return true;
  const year = Number(match[1]);
  return year < 1900 || year > new Date().getFullYear();
}

export function parseFlexibleNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = cleanText(value).replace(/\s/g, "").replace(/(?:TRY|TL|₺)/gi, "");
  if (!text || /^[-–—]+$/.test(text) || !/^-?[\d.,]+$/.test(text)) return null;

  const negative = text.startsWith("-");
  text = text.replace(/^-/, "");
  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  const separator = lastComma >= 0 && lastDot >= 0 ? (lastComma > lastDot ? "," : ".") : lastComma >= 0 ? "," : lastDot >= 0 ? "." : "";

  if (separator) {
    const parts = text.split(separator);
    const fractionLength = parts.at(-1)?.length || 0;
    const hasOtherSeparator = separator === "," ? text.includes(".") : text.includes(",");
    const decimal = fractionLength > 0 && fractionLength <= 2;
    if (decimal) {
      const other = separator === "," ? "." : ",";
      text = text.replace(new RegExp(`\\${other}`, "g"), "");
      const splitAt = text.lastIndexOf(separator);
      text = `${text.slice(0, splitAt).replace(new RegExp(`\\${separator}`, "g"), "")}.${text.slice(splitAt + 1)}`;
    } else {
      text = text.replace(/[.,]/g, "");
    }
    if (hasOtherSeparator && !decimal) text = text.replace(/[.,]/g, "");
  }

  const parsed = Number(`${negative ? "-" : ""}${text}`);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCurrency(value: number | null) {
  if (value === null) return "";
  return `${value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;
}

export function customerTypeFromId(tcVkn: string, name = "") {
  if (tcVkn.length === 10) return "Kurumsal";
  if (tcVkn.length === 11) return "Bireysel";
  return /kurum|tüzel|tuzel|şirket|sirket|ltd|a\.ş|aş|şti|ş\.t\.i/i.test(name) ? "Kurumsal" : "Bireysel";
}

export function buildHeaderMap(headers: string[], fields: ImportField[]) {
  const map: Record<string, string> = {};
  const used = new Set<string>();
  const normalizedHeaders = headers.map((header) => ({ header, normalized: normalizeHeader(header) }));
  const normalizedFields = fields.map((definition) => ({
    ...definition,
    aliases: definition.aliases.map(normalizeHeader),
  }));

  for (const { field, aliases } of normalizedFields) {
    const hit = normalizedHeaders.find(({ header, normalized }) => !used.has(header) && aliases.includes(normalized));
    if (hit) {
      map[field] = hit.header;
      used.add(hit.header);
    }
  }

  for (const { field, aliases } of normalizedFields) {
    if (map[field]) continue;
    const hit = normalizedHeaders.find(({ header, normalized }) =>
      !used.has(header) && aliases.some((alias) => alias.length >= 3 && normalized.includes(alias)),
    );
    if (hit) {
      map[field] = hit.header;
      used.add(hit.header);
    }
  }
  return map;
}

export function mapImportRow(row: ImportRow, headerMap: Record<string, string>, mode: ImportMode): MappedImportRow {
  const output: MappedImportRow = { ...EMPTY_MAPPED_ROW };
  for (const { field } of fieldsForMode(mode)) {
    const sourceKey = headerMap[field];
    output[field] = sourceKey ? cleanText(row[sourceKey]) : "";
  }

  output.name = cleanText(output.name);
  output.customer = cleanText(output.customer);
  output.tcVkn = extractTc(output.tcVkn);
  output.customerTcVkn = extractTc(output.customerTcVkn);
  output.customerBirthDate = normalizeDate(output.customerBirthDate);
  output.branch = parseBranch(output.branch);
  output.company = normalizeCompany(output.company);
  output.policyNo = cleanText(output.policyNo);
  output.startDate = normalizeDate(output.startDate);
  output.endDate = normalizeDate(output.endDate);
  output.plaka = normalizePlate(output.plaka);
  return output;
}

export function buildCustomerKey(data: Partial<MappedImportRow> | Record<string, unknown>) {
  const tcVkn = extractTc(data.tcVkn || data.customerTcVkn);
  if (tcVkn) return `tc:${tcVkn}`;
  const name = normalizeKey(data.name || data.customer || data.customerName);
  if (!name) return "";
  const sourceBirthDate = data.customerBirthDate || data.birthDate;
  const birthDate = isSingleValidDate(sourceBirthDate) && !isSuspiciousBirthDate(sourceBirthDate) ? normalizeDate(sourceBirthDate) : "";
  return `name:${name}|birth:${birthDate || "unknown"}`;
}

export function buildCustomerNameKey(data: Partial<MappedImportRow> | Record<string, unknown>) {
  return normalizeKey(data.name || data.customer || data.customerName);
}

export function buildPolicyKey(data: Partial<MappedImportRow> | Record<string, unknown>) {
  const policyNo = normalizeKey(data.policyNo);
  const company = normalizeKey(data.company);
  const customer = cleanText(data.importCustomerKey) || buildCustomerKey(data);
  const branch = normalizeKey(data.branch);
  const startDate = normalizeDate(data.startDate || data.issueDate);
  const risk = normalizePlate(data.plaka) || normalizeKey(data.uavt) || normalizeKey(data.documentSerial || data.belgeSeri);
  if (policyNo) return `policy:${policyNo}|company:${company}|customer:${customer}|branch:${branch}|start:${startDate}|risk:${risk}`;

  const endDate = normalizeDate(data.endDate);
  const netPremium = parseFlexibleNumber(data.netPremium);
  if (!customer && !branch && !startDate && !endDate && !risk) return "";
  return `fallback:${customer}|branch:${branch}|company:${company}|start:${startDate}|end:${endDate}|risk:${risk}|net:${netPremium ?? ""}`;
}

export function buildPolicyLooseKey(data: Partial<MappedImportRow> | Record<string, unknown>) {
  const policyNo = normalizeKey(data.policyNo);
  const company = normalizeKey(data.company);
  const customerName = normalizeKey(data.customer || data.customerName || data.name);
  const branch = normalizeKey(data.branch);
  const startDate = normalizeDate(data.startDate || data.issueDate);
  const endDate = normalizeDate(data.endDate);
  const risk = normalizePlate(data.plaka) || normalizeKey(data.uavt) || normalizeKey(data.documentSerial || data.belgeSeri);
  if (policyNo) return `loose-policy:${policyNo}|company:${company}|customer:${customerName}|branch:${branch}|start:${startDate}|risk:${risk}`;
  const netPremium = parseFlexibleNumber(data.netPremium);
  if (!customerName && !branch && !startDate && !endDate && !risk) return "";
  return `loose-fallback:${customerName}|branch:${branch}|company:${company}|start:${startDate}|end:${endDate}|risk:${risk}|net:${netPremium ?? ""}`;
}

export function mergeImportRows(current: MappedImportRow, incoming: MappedImportRow) {
  const merged = { ...current };
  for (const key of Object.keys(incoming)) {
    if (!merged[key] && incoming[key]) merged[key] = incoming[key];
  }
  if (incoming.cancellationNote && !current.cancellationNote) merged.cancellationNote = incoming.cancellationNote;
  if (isCancellationNote(incoming.cancellationNote) && !isCancellationNote(current.cancellationNote)) {
    merged.cancellationNote = incoming.cancellationNote;
  }
  return merged;
}

export function isCancellationNote(value: unknown) {
  const text = cleanText(value);
  return Boolean(text) && (normalizeKey(text).includes("iptal") || isSingleValidDate(text));
}

export function extractFirstDate(value: unknown) {
  const text = cleanText(value);
  const normalized = normalizeDate(text);
  if (isSingleValidDate(normalized)) return normalized;
  const match = text.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  return match ? formatDateParts(Number(match[1]), Number(match[2]), Number(match[3])) : "";
}

export function stableHash(value: unknown) {
  const text = String(value ?? "");
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toLocaleUpperCase("tr-TR").padStart(7, "0").slice(0, 7);
}

export function calculateDaysLeft(value: unknown) {
  const normalized = normalizeDate(value);
  const match = normalized.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return undefined;
  const end = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / 86400000);
}
