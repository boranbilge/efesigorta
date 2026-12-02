import { formatCurrency, formatTrDate, parseTRCurrency } from "@/lib/utils";
import { BRAND } from "@/config/brand";

type PdfRow = Array<string | number | undefined | null>;
type PdfRecord = Record<string, unknown>;
type ProposalGroup = { customerName: string; branch: string; items: PdfRecord[] };

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function text(value: unknown, fallback = "-") {
  return value === undefined || value === null || value === "" ? fallback : String(value);
}

function moneyInput(value: unknown) {
  return typeof value === "number" || typeof value === "string" ? value : 0;
}

function row(label: string, value: unknown) {
  return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(text(value))}</td></tr>`;
}

function table(headers: string[], rows: PdfRow[]) {
  return `
    <table class="data-table">
      <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
      <tbody>
        ${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${escapeHtml(text(cell))}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
  `;
}

function shell(title: string, subtitle: string, body: string) {
  const createdAt = new Date().toLocaleString("tr-TR");
  const reference = `SVD-${Date.now().toString(36).toUpperCase()}`;

  return `
    <!doctype html>
    <html lang="tr">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4; margin: 14mm; }
          * { box-sizing: border-box; }
          html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { background: #f3f6f8; color: #172033; font-family: Arial, Helvetica, sans-serif; margin: 0; }
          .document { background: #ffffff; border-top: 6px solid #0f766e; margin: 0 auto; min-height: 100vh; padding: 0 0 18px; }
          .header { border-bottom: 1px solid #cbd5e1; display: flex; justify-content: space-between; gap: 24px; padding: 18px 0 16px; }
          .brand-row { align-items: center; display: flex; gap: 10px; }
          .brand-mark { align-items: center; background: #0f766e; border-radius: 4px; color: #ffffff; display: inline-flex; font-size: 12px; font-weight: 800; height: 34px; justify-content: center; letter-spacing: .04em; width: 42px; }
          .brand { color: #111827; font-size: 21px; font-weight: 800; }
          .doc-type { color: #0f766e; font-size: 12px; font-weight: 800; letter-spacing: .04em; margin-bottom: 4px; text-transform: uppercase; }
          .muted { color: #64748b; font-size: 11px; line-height: 1.45; }
          .meta-grid { display: grid; gap: 6px; grid-template-columns: repeat(3, 1fr); margin: 14px 0 18px; }
          .meta-item { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px; }
          .meta-item span { color: #64748b; display: block; font-size: 9px; font-weight: 700; margin-bottom: 3px; text-transform: uppercase; }
          .meta-item b { color: #172033; display: block; font-size: 11px; }
          h1 { color: #111827; font-size: 24px; margin: 22px 0 4px; }
          h2 { border-bottom: 1px solid #cbd5e1; color: #334155; font-size: 12px; letter-spacing: .04em; margin: 22px 0 10px; padding-bottom: 6px; text-transform: uppercase; }
          table { border-collapse: collapse; margin-top: 8px; page-break-inside: avoid; width: 100%; }
          tr { page-break-inside: avoid; }
          th, td { border: 1px solid #d8e0ea; font-size: 10.5px; line-height: 1.35; padding: 7px 8px; text-align: left; vertical-align: top; }
          th { background: #eef6f5; color: #334155; font-weight: 700; width: 30%; }
          .data-table thead th { background: #0f766e; color: #ffffff; width: auto; }
          .data-table tbody tr:nth-child(even) td { background: #f8fafc; }
          .summary { display: grid; gap: 10px; grid-template-columns: repeat(3, 1fr); margin: 16px 0; page-break-inside: avoid; }
          .box { border: 1px solid #cbd5e1; border-left: 4px solid #0f766e; border-radius: 6px; padding: 10px; }
          .box span { color: #64748b; display: block; font-size: 10px; font-weight: 700; margin-bottom: 5px; text-transform: uppercase; }
          .box b { color: #111827; display: block; font-size: 15px; line-height: 1.25; }
          .footer { border-top: 1px solid #cbd5e1; color: #64748b; font-size: 10px; margin-top: 24px; padding-top: 10px; text-align: right; }
          .note { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #0f766e; border-radius: 6px; color: #475569; font-size: 11px; line-height: 1.5; padding: 10px; page-break-inside: avoid; }
          .compliance-note { color: #64748b; font-size: 9.5px; line-height: 1.45; margin-top: 16px; }
          .signature-grid { display: grid; gap: 12px; grid-template-columns: repeat(2, 1fr); margin-top: 22px; page-break-inside: avoid; }
          .signature-box { border-top: 1px solid #94a3b8; color: #475569; font-size: 10px; padding-top: 8px; }
          @media print {
            body { background: #ffffff; }
            .document { border-top-color: #0f766e; min-height: auto; }
          }
        </style>
      </head>
      <body>
        <main class="document">
          <div class="header">
            <div class="brand-row">
              <div class="brand-mark">AP</div>
              <div>
                <div class="brand">${BRAND.name}</div>
                <div class="muted">Acente operasyon ve müşteri bilgilendirme çıktısı</div>
              </div>
            </div>
            <div class="muted" style="text-align:right">
              <div class="doc-type">${escapeHtml(title)}</div>
              ${escapeHtml(subtitle)}
            </div>
          </div>
          <div class="meta-grid">
            <div class="meta-item"><span>Doküman No</span><b>${escapeHtml(reference)}</b></div>
            <div class="meta-item"><span>Oluşturulma</span><b>${escapeHtml(createdAt)}</b></div>
            <div class="meta-item"><span>Kaynak</span><b>${BRAND.name} Panel</b></div>
          </div>
          ${body}
          <div class="compliance-note">
            Bu doküman müşteri bilgilendirme ve acente operasyon takibi için hazırlanmıştır. Resmi poliçeleştirme, ödeme veya hasar değerlendirme öncesinde şirket ekranı ve sözleşme şartları esas alınır.
          </div>
          <div class="signature-grid">
            <div class="signature-box">Acente yetkilisi / tarih</div>
            <div class="signature-box">Müşteri onayı / tarih</div>
          </div>
          <div class="footer">Bu çıktı ${BRAND.name} paneli üzerinden hazırlanmıştır.</div>
        </main>
      </body>
    </html>
  `;
}

export function openPrintableDocument(title: string, html: string) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    throw new Error("Tarayıcı popup engelleyicisi PDF önizleme penceresini engelledi.");
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.document.title = title;
  // Yazdır / "PDF olarak kaydet" diyaloğunu güvenle aç (teklif + liste çıktılarında tutarlı davranış)
  const triggerPrint = () => {
    try {
      printWindow.focus();
      printWindow.print();
    } catch {
      /* popup kapanmış olabilir */
    }
  };
  if (printWindow.document.readyState === "complete") {
    setTimeout(triggerPrint, 350);
  } else {
    printWindow.onload = () => setTimeout(triggerPrint, 350);
  }
}

export function buildPolicyPdfHtml(policy: PdfRecord, customer?: PdfRecord) {
  const installmentRows = Array.isArray(policy.installmentPlan)
    ? policy.installmentPlan.map((item) => {
        const installment = item as PdfRecord;
        return [
          installment.order ? `${installment.order}. taksit` : "Taksit",
          String(installment.dueDate || "-"),
          formatCurrency(String(installment.amount || 0)),
          String(installment.status || "Bekliyor"),
        ];
      })
    : [];
  const body = `
    <h1>Poliçe Bilgi Formu</h1>
    <p class="muted">${escapeHtml(policy.policyNo || "Poliçe")} numaralı poliçe özeti.</p>
    <div class="summary">
      <div class="box"><span>Müşteri</span><b>${escapeHtml(policy.customer || customer?.name || "-")}</b></div>
      <div class="box"><span>Brüt Prim</span><b>${escapeHtml(policy.premium || "-")}</b></div>
      <div class="box"><span>Durum</span><b>${escapeHtml(policy.renewalStatus || policy.status || "Aktif")}</b></div>
    </div>
    <h2>Poliçe Detayları</h2>
    <table><tbody>
      ${row("Poliçe No", policy.policyNo)}
      ${row("Sigorta Şirketi", policy.company)}
      ${row("Branş", policy.branch)}
      ${row("Başlangıç", policy.startDate)}
      ${row("Bitiş", policy.endDate)}
      ${row("Plaka / Risk", policy.plaka && policy.plaka !== "none" ? policy.plaka : policy.uavt || policy.branch)}
      ${row("Teminat Özeti", policy.coverageSummary)}
      ${row("Teminat Limiti", policy.coverageLimit)}
      ${row("Muafiyet", policy.deductible)}
    </tbody></table>
    <h2>Müşteri Bilgileri</h2>
    <table><tbody>
      ${row("Ad / Ünvan", customer?.name || policy.customer)}
      ${row("Telefon", customer?.phone)}
      ${row("E-posta", customer?.email)}
      ${row("TC/VKN", customer?.tcVkn)}
    </tbody></table>
    ${installmentRows.length ? `<h2>Taksit Planı</h2>${table(["Taksit", "Vade", "Tutar", "Durum"], installmentRows)}` : ""}
  `;
  return shell("Poliçe Bilgi Formu", text(policy.policyNo, "Poliçe"), body);
}

export function buildProposalPdfHtml(group: ProposalGroup) {
  const sorted = [...group.items].sort((a, b) => parseTRCurrency(moneyInput(a.premium ?? a.bestOffer)) - parseTRCurrency(moneyInput(b.premium ?? b.bestOffer)));
  const best = sorted[0];
  const rows = sorted.map((proposal) => [
    text(proposal.company, "Şirket"),
    formatCurrency(moneyInput(proposal.premium ?? proposal.bestOffer)),
    `${text(proposal.installments, "1")} taksit`,
    text(proposal.coverages, "Standart teminat"),
    text(proposal.deductible, "Belirtilmedi"),
    proposal.validUntil ? formatTrDate(proposal.validUntil) : "-",
  ]);
  const body = `
    <h1>Teklif Karşılaştırma Formu</h1>
    <p class="muted">${escapeHtml(group.customerName)} için ${escapeHtml(group.branch)} teklif alternatifleri.</p>
    <div class="summary">
      <div class="box"><span>Müşteri</span><b>${escapeHtml(group.customerName)}</b></div>
      <div class="box"><span>Branş</span><b>${escapeHtml(group.branch)}</b></div>
      <div class="box"><span>En Uygun</span><b>${escapeHtml(best ? formatCurrency(moneyInput(best.premium ?? best.bestOffer)) : "-")}</b></div>
    </div>
    <h2>Şirket Alternatifleri</h2>
    ${table(["Şirket", "Prim", "Taksit", "Teminat", "Muafiyet", "Geçerlilik"], rows)}
    <h2>Not</h2>
    <div class="note">Bu form müşteri görüşmesi için hazırlanmıştır. Nihai poliçeleştirme öncesinde şirket ekranı, teminat şartları ve ödeme planı tekrar doğrulanmalıdır.</div>
  `;
  return shell("Teklif Karşılaştırma Formu", `${group.customerName} - ${group.branch}`, body);
}

function percentInput(value: unknown, fallback = 18) {
  const parsed = parseTRCurrency(moneyInput(value));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function buildRenewalOfferPdfHtml(policy: PdfRecord, options: { increaseRate?: number | string } = {}) {
  const increaseRate = percentInput(policy.renewalOfferIncreaseRate ?? options.increaseRate, 18);
  const nextPremium = Math.round(parseTRCurrency(moneyInput(policy.premium)) * (1 + increaseRate / 100));
  const body = `
    <h1>Yenileme Teklif Hazırlığı</h1>
    <p class="muted">${escapeHtml(policy.customer || "Müşteri")} için yenileme görüşmesinde kullanılacak ön teklif çıktısı.</p>
    <div class="summary">
      <div class="box"><span>Mevcut Poliçe</span><b>${escapeHtml(policy.policyNo || "-")}</b></div>
      <div class="box"><span>Mevcut Prim</span><b>${escapeHtml(policy.premium || "-")}</b></div>
      <div class="box"><span>Ön Teklif</span><b>${escapeHtml(formatCurrency(nextPremium))}</b></div>
    </div>
    <h2>Yenileme Bilgileri</h2>
    <table><tbody>
      ${row("Müşteri", policy.customer)}
      ${row("Branş", policy.branch)}
      ${row("Şirket", policy.company)}
      ${row("Bitiş Tarihi", policy.endDate)}
      ${row("Plaka / Risk", policy.plaka && policy.plaka !== "none" ? policy.plaka : policy.uavt || "-")}
      ${row("Teklif Artış Oranı", `%${increaseRate}`)}
      ${row("Sorumlu", policy.renewalAssignee || policy.satisTemsilcisi)}
      ${row("Önerilen Takip", "WhatsApp ile teklif paylaşımı ve 24 saat içinde telefon takibi")}
    </tbody></table>
    <h2>Müşteri Mesaj Taslağı</h2>
    <div class="note">Merhaba ${escapeHtml(policy.customer || "")}, ${escapeHtml(policy.policyNo || "")} numaralı poliçenizin yenileme tarihi yaklaşıyor. Size özel yenileme teklifimizi incelemeniz için hazırladık.</div>
  `;
  return shell("Yenileme Teklif Hazırlığı", text(policy.policyNo, "Yenileme"), body);
}

// Elle girilen şirket/fiyatlardan teklif PDF'i (en uygun işaretli, fiyata göre sıralı).
export function buildQuoteOfferPdfHtml(
  policy: PdfRecord,
  rows: Array<{ company: string; premium: string; best?: boolean }>,
) {
  const tableRows: PdfRow[] = rows.map((r) => [
    r.company || "-",
    r.premium ? `${r.premium} TL` : "-",
    r.best ? "✓ En uygun" : "",
  ]);
  const body = `
    <h1>Yenileme Teklifi</h1>
    <p class="muted">${escapeHtml(policy.customer || "Müşteri")} · ${escapeHtml(policy.branch || "")}${policy.policyNo ? ` · ${escapeHtml(policy.policyNo)}` : ""}</p>
    <h2>Şirket Teklifleri</h2>
    ${table(["Şirket", "Brüt Prim", "Durum"], tableRows)}
    <h2>Not</h2>
    <div class="note">En uygun teklif işaretlenmiştir. Nihai poliçeleştirme öncesinde şirket ekranı, teminat şartları ve ödeme planı tekrar doğrulanır.</div>
  `;
  return shell("Yenileme Teklifi", `${policy.customer || ""} - ${policy.branch || ""}`, body);
}
