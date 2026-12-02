import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseTRCurrency(val: string | number): number {
  if (typeof val === "number") return val;
  if (!val) return 0;
  // Remove currency symbols, spaces, and non-numeric chars except . and ,
  let clean = val.replace(/[^0-9,.-]/g, '').trim();
  if (!clean) return 0;
  // Turkish format: 17.720,50 → dots are thousands, comma is decimal
  // If has both dot and comma: 17.720,50 → remove dots, replace comma with dot
  if (clean.includes(',') && clean.includes('.')) {
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes(',')) {
    // Only comma: could be 1.720 or 17,50
    clean = clean.replace(',', '.');
  } else if ((clean.match(/\./g) || []).length > 1) {
    // Multiple dots: 17.720.000 → remove all dots (thousands separators)
    clean = clean.replace(/\./g, '');
  } else if (clean.includes('.')) {
    // Single dot: could be 17.720 (thousands) or 17.50 (decimal)
    // If 3 digits after dot and nothing else → likely thousands separator
    const parts = clean.split('.');
    if (parts[1]?.length === 3 && parts.length === 2) {
      // Likely thousands: 17.720
      clean = clean.replace('.', '');
    }
    // Otherwise it's a decimal: 17.50
  }
  return parseFloat(clean) || 0;
}

export function formatCurrency(amount: number | string) {
  const num = parseTRCurrency(amount);
  if (isNaN(num)) return "0,00 ₺";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(num);
}

// DD.MM.YYYY / ISO / Firestore Timestamp / Date / number → Date | null
export function parseTrDate(d: any): Date | null {
  if (!d) return null;
  if (d instanceof Date) return isNaN(d.getTime()) ? null : d;
  if (d && typeof d.toDate === "function") {
    const jd = d.toDate();
    return isNaN(jd.getTime()) ? null : jd;
  }
  if (typeof d === "number") {
    const jd = new Date(d);
    return isNaN(jd.getTime()) ? null : jd;
  }
  if (typeof d === "string") {
    const trimmed = d.trim();
    if (!trimmed) return null;
    const tr = trimmed.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (tr) return new Date(Number(tr[3]), Number(tr[2]) - 1, Number(tr[1]));
    const jd = new Date(trimmed);
    return isNaN(jd.getTime()) ? null : jd;
  }
  return null;
}

// Tarih formatlamak için güvenli helper.
// DD.MM.YYYY, ISO (YYYY-MM-DD), Firestore Timestamp, JS Date, number — hepsini DD.MM.YYYY'a çevirir.
// Geçersiz/null → "-"
export function formatTrDate(d: any): string {
  if (!d) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  const fromJsDate = (jd: Date) => `${pad(jd.getDate())}.${pad(jd.getMonth() + 1)}.${jd.getFullYear()}`;

  if (typeof d === "string") {
    const trimmed = d.trim();
    if (!trimmed || trimmed.toLowerCase() === "invalid date") return "-";
    // DD.MM.YYYY
    const tr = trimmed.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (tr) return trimmed;
    // ISO YYYY-MM-DD (veya YYYY-MM-DDTHH:mm:ss...)
    const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
    // Son çare: JS Date dene
    const jd = new Date(trimmed);
    if (!isNaN(jd.getTime())) return fromJsDate(jd);
    return "-";
  }
  // Firestore Timestamp
  if (d && typeof d.toDate === "function") {
    const jd = d.toDate();
    return isNaN(jd.getTime()) ? "-" : fromJsDate(jd);
  }
  // Date object veya number
  const jd = d instanceof Date ? d : new Date(d);
  return isNaN(jd.getTime()) ? "-" : fromJsDate(jd);
}

export function formatUSD(amount: number | string) {
  let num;
  if (typeof amount === "string") {
    const cleanStr = amount.replace(/[^0-9,.-]/g, '');
    let standardStr = cleanStr;
    if (cleanStr.includes(',') && cleanStr.includes('.')) {
      standardStr = cleanStr.replace(/\./g, '').replace(',', '.');
    } else if (cleanStr.includes(',')) {
      standardStr = cleanStr.replace(',', '.');
    }
    num = parseFloat(standardStr);
  } else {
    num = amount;
  }
  if (isNaN(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num);
}
