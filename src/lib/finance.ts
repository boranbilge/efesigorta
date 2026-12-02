import { formatTrDate, parseTRCurrency, parseTrDate } from "@/lib/utils";

export type AgingBucketKey = "current" | "d1_7" | "d8_15" | "d16_30" | "d31_plus";

export const AGING_BUCKETS: { key: AgingBucketKey; label: string; tone: string }[] = [
  { key: "current", label: "Güncel", tone: "text-emerald-700 bg-emerald-50 border-emerald-100" },
  { key: "d1_7", label: "1-7 gün", tone: "text-amber-700 bg-amber-50 border-amber-100" },
  { key: "d8_15", label: "8-15 gün", tone: "text-orange-700 bg-orange-50 border-orange-100" },
  { key: "d16_30", label: "16-30 gün", tone: "text-rose-700 bg-rose-50 border-rose-100" },
  { key: "d31_plus", label: "31+ gün", tone: "text-red-800 bg-red-50 border-red-100" },
];

export type CollectionInstallmentRow = {
  id: string;
  recordId: string;
  record: any;
  customer: string;
  customerId?: string;
  policyNo: string;
  amount: number;
  paid: boolean;
  dueDate: string;
  dueDateObj: Date | null;
  method: string;
  channel: string;
  channelLabel: string;
  status: string;
  daysOverdue: number;
  bucket: AgingBucketKey;
  installmentIndex?: number;
  installmentCount?: number;
  receiptNo?: string;
};

function normalizeText(value: any): string {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR");
}

export function normalizeCollectionStatus(value: any): "paid" | "partial" | "pending" {
  const status = normalizeText(value);
  if (["ödendi", "odendi", "tamamlandı", "tamamlandi", "başarılı", "basarili", "kapali"].includes(status)) {
    return "paid";
  }
  if (["kısmi", "kismi", "taksitli", "parçalı", "parcali"].includes(status)) return "partial";
  return "pending";
}

export function collectionTotalAmount(record: any): number {
  return parseTRCurrency(record?.amount ?? record?.totalAmount ?? 0);
}

export function collectionPaidAmount(record: any): number {
  if (Array.isArray(record?.schedule) && record.schedule.length > 0) {
    return record.schedule
      .filter((item: any) => item?.paid)
      .reduce((sum: number, item: any) => sum + parseTRCurrency(item?.amount ?? 0), 0);
  }
  if (record?.paidAmount !== undefined) return parseTRCurrency(record.paidAmount);
  return normalizeCollectionStatus(record?.status) === "paid" ? collectionTotalAmount(record) : 0;
}

export function collectionRemainingAmount(record: any): number {
  return Math.max(0, collectionTotalAmount(record) - collectionPaidAmount(record));
}

export function daysOverdueFromDate(date: any, today = new Date()): number {
  const due = parseTrDate(date);
  if (!due) return 0;
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  return Math.max(0, Math.floor((todayStart.getTime() - dueStart.getTime()) / 86_400_000));
}

export function agingBucket(daysOverdue: number): AgingBucketKey {
  if (daysOverdue <= 0) return "current";
  if (daysOverdue <= 7) return "d1_7";
  if (daysOverdue <= 15) return "d8_15";
  if (daysOverdue <= 30) return "d16_30";
  return "d31_plus";
}

export function paymentChannelGroup(method: any): string {
  const text = normalizeText(method);
  if (["cash", "bank", "mail_order", "card", "check", "other"].includes(text)) return text;
  if (text.includes("nakit") || text.includes("elden") || text.includes("kasa")) return "cash";
  if (text.includes("havale") || text.includes("eft") || text.includes("banka")) return "bank";
  if (text.includes("mail")) return "mail_order";
  if (text.includes("kart") || text.includes("pos")) return "card";
  if (text.includes("çek") || text.includes("cek")) return "check";
  return "other";
}

export function paymentChannelLabel(method: any): string {
  const group = paymentChannelGroup(method);
  if (group === "cash") return "Kasa";
  if (group === "bank") return "Banka";
  if (group === "mail_order") return "Mail Order";
  if (group === "card") return "POS/Kart";
  if (group === "check") return "Çek";
  return "Diğer";
}

export function collectionInstallmentRows(record: any, today = new Date()): CollectionInstallmentRow[] {
  const schedule = Array.isArray(record?.schedule) ? record.schedule : [];
  const method = record?.paymentChannel || record?.method || "nakit";
  const channel = paymentChannelGroup(method);
  const channelLabel = paymentChannelLabel(method);

  if (schedule.length > 0) {
    return schedule.map((item: any, index: number) => {
      const dueDate = formatTrDate(item?.dueDate || record?.dueDate || record?.date);
      const days = item?.paid ? 0 : daysOverdueFromDate(dueDate, today);
      return {
        id: `${record.id}-${index}`,
        recordId: record.id,
        record,
        customer: record?.customer || record?.customerName || "-",
        customerId: record?.customerId,
        policyNo: record?.policyNo || "-",
        amount: parseTRCurrency(item?.amount ?? 0),
        paid: Boolean(item?.paid),
        dueDate,
        dueDateObj: parseTrDate(dueDate),
        method,
        channel,
        channelLabel,
        status: item?.paid ? "Ödendi" : days > 0 ? "Gecikmiş" : "Bekliyor",
        daysOverdue: days,
        bucket: agingBucket(days),
        installmentIndex: index + 1,
        installmentCount: schedule.length,
        receiptNo: record?.receiptNo,
      };
    });
  }

  const paid = normalizeCollectionStatus(record?.status) === "paid";
  const dueDate = formatTrDate(record?.dueDate || record?.date);
  const days = paid ? 0 : daysOverdueFromDate(dueDate, today);
  return [{
    id: record.id,
    recordId: record.id,
    record,
    customer: record?.customer || record?.customerName || "-",
    customerId: record?.customerId,
    policyNo: record?.policyNo || "-",
    amount: paid ? collectionTotalAmount(record) : collectionRemainingAmount(record),
    paid,
    dueDate,
    dueDateObj: parseTrDate(dueDate),
    method,
    channel,
    channelLabel,
    status: paid ? "Ödendi" : days > 0 ? "Gecikmiş" : (record?.status || "Bekliyor"),
    daysOverdue: days,
    bucket: agingBucket(days),
    receiptNo: record?.receiptNo,
  }];
}
