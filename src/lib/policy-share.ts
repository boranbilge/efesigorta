import { toast } from "sonner";
import { BRAND } from "@/config/brand";
import { buildPolicyPdfHtml, openPrintableDocument } from "@/lib/pdf-documents";

/** Poliçe bilgi formu (PDF) ve WhatsApp paylaşımı — liste, detay penceresi ve detay sayfası aynı çıktıyı kullanır. */

type AnyPolicy = Record<string, any>;

const val = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s && s !== "undefined" && s !== "null" ? s : "";
};

export function printPolicySummary(policy: AnyPolicy, customer?: AnyPolicy) {
  try {
    openPrintableDocument(`Poliçe-${policy.policyNo || policy.id || ""}`, buildPolicyPdfHtml(policy, customer));
  } catch (error) {
    toast.error("PDF açılamadı", { description: error instanceof Error ? error.message : "Açılır pencerelere izin verin." });
  }
}

/** WhatsApp'ı poliçe özeti mesajıyla açar. Telefon yoksa kişi seçimi WhatsApp'ta yapılır. */
export function sharePolicyOnWhatsApp(policy: AnyPolicy, phone?: string) {
  const name = val(policy.sigortaEttiren) || val(policy.customer);
  const details = [
    val(policy.policyNo) && `• Poliçe No: ${val(policy.policyNo)}`,
    val(policy.company) && `• Şirket: ${val(policy.company)}`,
    val(policy.plaka) && `• Plaka: ${val(policy.plaka)}`,
    (val(policy.startDate) || val(policy.endDate)) && `• Süre: ${val(policy.startDate)} – ${val(policy.endDate)}`,
    val(policy.premium) && `• Prim: ${val(policy.premium)}`,
  ].filter(Boolean) as string[];
  const lines = [
    `Merhaba${name ? " " + name : ""},`,
    "",
    `${val(policy.branch) || "Poliçe"} poliçenizin bilgileri:`,
    ...details,
    "",
    "Sorularınız için bize her zaman ulaşabilirsiniz.",
    BRAND.name,
  ];
  const text = encodeURIComponent(lines.join("\n"));
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "90" + digits.slice(1);
  if (digits.length === 10 && digits.startsWith("5")) digits = "90" + digits;
  const url = digits.length >= 11 ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, "_blank", "noopener,noreferrer");
}
