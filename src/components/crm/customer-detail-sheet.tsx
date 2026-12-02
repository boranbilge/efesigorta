"use client";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Phone, Mail, FileText, CheckCircle2, Car, Calendar, CreditCard, PenTool, Trash2, Edit, PhoneCall, Plus, Send, Wallet } from "lucide-react";
import { listenCustomerVehicles, updateCustomer, deleteVehicle, listenPolicies, addCallLog, listenCallLogs, deleteCallLog, listenCustomerDebts, addCustomerDebt, updateCustomerDebt, deleteCustomerDebt, addDebtPayment, addTransaction } from "@/lib/firebase/firestore";
import { todayDotString, toPeriodId } from "@/lib/commission";
import { parseTRCurrency, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { canViewSensitiveField, maskSensitiveValue } from "@/lib/permissions";
import { getCustomerLeadStatus, getCustomerRiskLevel, getCustomerRiskScore, getLeadStatusClass, getRiskBadgeClass } from "@/lib/customer-insights";
import { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CustomerDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: any;
}
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AddVehicleDialog } from "./add-vehicle-dialog";
import { BRAND } from "@/config/brand";

export function CustomerDetailSheet({ open, onOpenChange, customer }: CustomerDetailSheetProps) {
  const { user } = useAuth();
  const canViewIdentityFields = canViewSensitiveField(user?.role, "identity");
  const canViewContactFields = canViewSensitiveField(user?.role, "contact");
  const canViewFinancialFields = canViewSensitiveField(user?.role, "financial");
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [editingVehicle, setEditingVehicle] = useState<any>(null);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [callNote, setCallNote] = useState("");
  const [callLoading, setCallLoading] = useState(false);
  const [debts, setDebts] = useState<any[]>([]);
  const [newDebtAmount, setNewDebtAmount] = useState("");
  const [newDebtDesc, setNewDebtDesc] = useState("");
  const [newDebtDueDate, setNewDebtDueDate] = useState("");
  const [addingDebt, setAddingDebt] = useState(false);
  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("nakit");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!customer?.id) return;
    const unsub = listenCustomerVehicles(customer.id, setVehicles);
    const unsubP = listenPolicies((all) => {
      setPolicies(all.filter((p) => p.customerId === customer.id || p.customer === customer.name));
    });
    const unsubCL = listenCallLogs(customer.id, setCallLogs);
    const unsubD = listenCustomerDebts((all) => {
      setDebts(all.filter((d: any) => d.customerId === customer.id));
    });
    return () => { unsub(); unsubP(); unsubCL(); unsubD(); }
  }, [customer?.id]);

  const handleAddDebt = async () => {
    if (!customer) return;
    const amt = parseFloat(newDebtAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Geçerli bir tutar girin.");
      return;
    }
    setAddingDebt(true);
    try {
      const dueDate = newDebtDueDate || todayDotString();
      const parts = dueDate.split(".");
      const periodId = parts.length === 3 ? toPeriodId(parseInt(parts[2]), parseInt(parts[1])) : "";
      await addCustomerDebt({
        customerId: customer.id,
        customerName: customer.name,
        totalAmount: amt,
        paidAmount: 0,
        remainingAmount: amt,
        description: newDebtDesc.trim() || "Manuel açılan cari borç",
        status: "acik",
        dueDate,
        issueDate: dueDate,
        periodId,
      });
      setNewDebtAmount("");
      setNewDebtDesc("");
      setNewDebtDueDate("");
      toast.success("Borç eklendi. Borç Takibi sayfasında da görünecek.");
    } catch (e: any) {
      toast.error("Hata: " + (e?.message || "bilinmeyen"));
    } finally {
      setAddingDebt(false);
    }
  };

  const handlePayDebt = async (debt: any) => {
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Geçerli bir tutar girin.");
      return;
    }
    const remaining = parseFloat(String(debt.remainingAmount || debt.totalAmount || 0));
    if (amt > remaining + 0.01) {
      toast.error(`Tahsilat tutarı kalan borçtan (${formatCurrency(remaining)}) fazla olamaz.`);
      return;
    }
    setPaying(true);
    try {
      const newPaid = parseFloat(String(debt.paidAmount || 0)) + amt;
      const newRemaining = Math.max(remaining - amt, 0);
      const newStatus = newRemaining <= 0.009 ? "kapali" : "acik";
      const today = todayDotString();
      const parts = today.split(".");
      const periodId = parts.length === 3 ? toPeriodId(parseInt(parts[2]), parseInt(parts[1])) : "";

      await addDebtPayment({
        debtId: debt.id,
        customerId: debt.customerId,
        customerName: debt.customerName,
        amount: amt,
        method: payMethod,
        date: today,
        periodId,
      });
      await updateCustomerDebt(debt.id, {
        paidAmount: newPaid,
        remainingAmount: newRemaining,
        status: newStatus,
      });
      // Kasa hareketine yansıt
      await addTransaction({
        type: "tahsilat",
        amount: amt,
        description: `${debt.customerName} - cari borç tahsilatı`,
        category: "borc_tahsilat",
        paymentMethod: payMethod,
        date: today,
        periodId,
        debtId: debt.id,
      });
      setPayingDebtId(null);
      setPayAmount("");
      setPayMethod("nakit");
      toast.success(newStatus === "kapali" ? "Borç kapatıldı." : "Tahsilat eklendi.");
    } catch (e: any) {
      toast.error("Hata: " + (e?.message || "bilinmeyen"));
    } finally {
      setPaying(false);
    }
  };

  const handleDeleteDebt = async (debt: any) => {
    if (!confirm("Bu borç kaydını silmek istiyor musunuz?")) return;
    try {
      await deleteCustomerDebt(debt.id);
      toast.success("Borç silindi.");
    } catch (e: any) {
      toast.error("Silinemedi: " + (e?.message || "bilinmeyen"));
    }
  };

  const totalOpenDebt = debts
    .filter((d) => (d.status || "acik") !== "kapali")
    .reduce((sum, d) => sum + parseFloat(String(d.remainingAmount || d.totalAmount || 0)), 0);
  const totalPaidDebt = debts.reduce((sum, d) => sum + parseFloat(String(d.paidAmount || 0)), 0);

  if (!customer) return null;
  const riskScore = getCustomerRiskScore(customer);
  const riskLevel = getCustomerRiskLevel(riskScore);
  const leadStatus = getCustomerLeadStatus(customer);

  return (
    <Sheet open={open} onOpenChange={(isOpen) => {
      // If editing a vehicle, don't close the underlying sheet.
      if (!isOpen && editingVehicle) return;
      onOpenChange(isOpen);
    }}>
      <SheetContent
        side="bottom"
        className="!h-[92vh] !max-h-[92vh] w-full overflow-y-auto p-0 flex flex-col bg-slate-50/50 rounded-t-2xl !sm:max-w-none"
      >
        {/* Mobil tutamaç çubuğu */}
        <div className="flex justify-center pt-2 pb-1 shrink-0">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>
        <SheetHeader className="p-6 bg-white border-b border-slate-200/60 max-w-6xl w-full mx-auto">
          <div className="flex items-start gap-4">
            <Avatar className="h-14 w-14 border border-slate-200 shadow-sm">
              <AvatarFallback className="bg-stone-900 text-white text-lg font-bold">
                {customer.name?.substring(0, 2).toUpperCase() || "AÇ"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg flex items-center justify-between gap-2">
                <span className="text-slate-900 font-bold truncate">{customer.name}</span>
                <Badge variant="outline" className={customer.status === "Pasif" ? "bg-slate-50 text-slate-600 border-slate-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}>
                  {customer.status || "Aktif"}
                </Badge>
              </SheetTitle>
              <SheetDescription className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-slate-500">#{customer.id?.substring(0, 6).toUpperCase()}</span>
                <span className="text-slate-300">•</span>
                <span className="text-xs text-slate-600">{customer.type}</span>
                {customer.segment && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-xs text-slate-600">Segment {customer.segment}</span>
                  </>
                )}
                <Badge variant="outline" className={getRiskBadgeClass(riskLevel)}>
                  Risk {riskScore} · {riskLevel}
                </Badge>
                <Badge variant="outline" className={getLeadStatusClass(leadStatus)}>
                  {leadStatus}
                </Badge>
              </SheetDescription>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
            <div className="rounded-lg p-3 border border-slate-200/60 shadow-sm bg-white">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center shrink-0">
                  <Phone className="h-5 w-5 text-stone-700" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">İletişim</p>
                  <p className="text-sm font-semibold text-slate-800 truncate">{maskSensitiveValue(customer.phone, canViewContactFields)}</p>
                  <p className="text-[11px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                    <Mail className="h-3 w-3" /> {maskSensitiveValue(customer.email, canViewContactFields, "Belirtilmemiş")}
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-lg p-3 border border-slate-200/60 shadow-sm bg-white">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center shrink-0">
                  <CreditCard className="h-5 w-5 text-stone-700" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">TC / VKN</p>
                  <p className="text-sm font-semibold font-mono text-slate-800 truncate">{maskSensitiveValue(customer.tcVkn, canViewIdentityFields)}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <Button size="sm" className="bg-stone-900 hover:bg-stone-800" onClick={() => {
              if (vehicles.length === 0) {
                toast.error("Dışa aktarılacak araç bulunamadı.");
                return;
              }
              const rows = vehicles.map((v) => ({
                "Plaka": v.plate || "",
                "Marka": v.brand || "",
                "Model": v.model || "",
                "Yıl": v.modelYear || "",
                "Motor No": v.engine || "",
                "Şasi No": v.vin || "",
                "Muayene": v.motDate || "",
              }));
              const ws = XLSX.utils.json_to_sheet(rows);
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, "Araçlar");
              XLSX.writeFile(wb, `${customer.name.replace(/\s+/g, "_")}_Araclari.xlsx`);
              toast.success("Araçlar Excel'e aktarıldı.");
            }}>
              <FileText className="w-4 h-4 mr-2" />
              Excel 
            </Button>

            <Button size="sm" variant="outline" className="border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => {
              if (vehicles.length === 0) {
                toast.error("Dışa aktarılacak araç bulunamadı.");
                return;
              }
              const printWindow = window.open('', '_blank');
              if (!printWindow) {
                toast.error("Lütfen tarayıcınızın Popup engelleyicisini kapatın.");
                return;
              }
              const headers = ["Plaka", "Marka", "Model", "Yıl", "Motor No", "Şasi No", "Muayene"];
              const rows = vehicles.map(v => [
                v.plate || "-", v.brand || "-", v.model || "-", v.modelYear || "-", v.engine || "-", v.vin || "-", 
                v.motDate || "-"
              ]);

              const html = `
                <html>
                  <head>
                    <title>${customer.name} - Araç Kayıtları PDF</title>
                    <style>
                      body { font-family: sans-serif; padding: 20px; color: #333; }
                      table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
                      th { background-color: #f8fafc; color: #475569; font-weight: bold; }
                      h2 { margin-bottom: 5px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
                      .footer { margin-top: 30px; font-size: 10px; color: #94a3b8; text-align: right; }
                    </style>
                  </head>
                  <body>
                    <h2>${customer.name}</h2>
                    <p style="margin:0; font-size:12px; color:#64748b;">Sigortalı Araç Kayıtları Dökümü</p>
                    <table>
                      <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
                      <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
                    </table>
                    <div class="footer">${BRAND.name} - ${new Date().toLocaleDateString('tr-TR')}</div>
                    <script>
                      window.onload = function() { window.print(); }
                    </script>
                  </body>
                </html>
              `;
              
              // Original bulk export functionality kept intact...
              printWindow.document.open();
              printWindow.document.write(html);
              printWindow.document.close();
              toast.success("Tüm araçların PDF önizlemesi hazırlanıyor...");
            }}>
              <FileText className="w-4 h-4 mr-2" />
              Tümünü Yazdır
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-5 mb-6 h-11 p-1 bg-white border border-slate-200/60 shadow-sm rounded-lg">
              <TabsTrigger value="overview" className="text-sm font-medium data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-slate-500 rounded-md">Özet</TabsTrigger>
              <TabsTrigger value="policies" className="text-sm font-medium data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-slate-500 rounded-md">Poliçeler</TabsTrigger>
              <TabsTrigger value="calls" className="text-sm font-medium data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-slate-500 rounded-md">Aramalar</TabsTrigger>
              <TabsTrigger value="finance" className="text-sm font-medium data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-slate-500 rounded-md">Finans</TabsTrigger>
              <TabsTrigger value="assets" className="text-sm font-medium data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-slate-500 rounded-md">Varlıklar</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4 outline-none">
              {(() => {
                const activePolicies = policies.filter(p => !p.type?.includes("iptal") && p.renewalStatus !== "İptal");
                const cancelledPolicies = policies.filter(p => p.type?.includes("iptal") || p.renewalStatus === "İptal");
                const totalPremium = activePolicies.reduce((acc, p) => acc + parseTRCurrency(p.premium || "0"), 0);
                const totalCommission = activePolicies.reduce((acc, p) => acc + parseTRCurrency(p.commissionValue || "0"), 0);
                return (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card className="p-4 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center shrink-0">
                          <FileText className="h-5 w-5 text-stone-700" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Aktif Poliçe</p>
                          <p className="text-xl font-bold text-slate-800">{activePolicies.length}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-4 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                          <CreditCard className="h-5 w-5 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Toplam Prim</p>
                          <p className="text-base font-bold text-slate-800 truncate">{canViewFinancialFields ? formatCurrency(totalPremium) : "••••••"}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-4 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-amber-50 rounded-lg flex items-center justify-center shrink-0">
                          <CreditCard className="h-5 w-5 text-amber-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Toplam Komisyon</p>
                          <p className="text-base font-bold text-slate-800 truncate">{canViewFinancialFields ? formatCurrency(totalCommission) : "••••••"}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-4 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-rose-50 rounded-lg flex items-center justify-center shrink-0">
                          <Trash2 className="h-5 w-5 text-rose-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">İptal Poliçe</p>
                          <p className="text-xl font-bold text-slate-800">{cancelledPolicies.length}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-4 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center shrink-0">
                          <Car className="h-5 w-5 text-stone-700" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Toplam Araç</p>
                          <p className="text-xl font-bold text-slate-800">{vehicles.length}</p>
                        </div>
                      </div>
                    </Card>
                  </div>
                );
              })()}

              <Card className="rounded-xl border-slate-200/60 shadow-sm mt-4 overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-white text-sm font-semibold text-slate-800 flex items-center justify-between">
                  <span className="flex items-center gap-2"><Calendar className="h-4 w-4 text-slate-500" /> Son Poliçe Hareketleri</span>
                  <Badge variant="outline" className="text-[10px]">{policies.length}</Badge>
                </div>
                <CardContent className="p-0 bg-white rounded-b-xl">
                  {policies.length > 0 ? (
                    <div className="flex flex-col divide-y divide-slate-100">
                      {policies.slice(0, 5).map(p => {
                        const isCancelled = p.type?.includes("iptal") || p.renewalStatus === "İptal";
                        return (
                          <div key={p.id} className="flex items-center justify-between p-3 px-4 hover:bg-slate-50 transition-colors">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${isCancelled ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                                {isCancelled ? <Trash2 className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-semibold text-slate-800 capitalize truncate">{p.branch} - {p.company}</span>
                                <span className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                                  <Calendar className="h-3 w-3" /> {p.issueDate || p.startDate || "-"}
                                  {p.plaka && <span className="ml-1 font-mono font-bold text-amber-700 bg-amber-50 px-1 rounded">{p.plaka}</span>}
                                </span>
                              </div>
                            </div>
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-md shrink-0 ${isCancelled ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                              {canViewFinancialFields ? p.premium || "-" : "••••••"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-slate-400">
                      <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                      Hiçbir işlem kaydı bulunamadı.
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="policies" className="outline-none">
              <div className="space-y-3 mt-4">
                {policies.length > 0 ? (
                  policies.map(p => (
                    <Card key={p.id} className="overflow-hidden border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-3">
                            <div className="bg-stone-100 p-2.5 rounded-full text-stone-700">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800 text-lg">{p.branch} - {p.company}</span>
                              <div className="flex items-center gap-2 mt-1 mb-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border bg-stone-100 text-stone-900 border-stone-200">
                                  No: {p.policyNo}
                                </span>
                                {p.plaka && (
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200 uppercase tracking-wider">
                                    {p.plaka}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground">Bitiş: {p.endDate || "Belirtilmedi"}</span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2 text-right">
                             <Badge variant="outline" className={p.renewalStatus === "Aktif" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50"}>{p.renewalStatus || "Aktif"}</Badge>
                             <span className="font-semibold text-slate-800">{canViewFinancialFields ? p.netPremium || p.premium : "••••••"}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="p-6 text-center bg-white border border-slate-200/60 rounded-xl shadow-sm">
                    <FileText className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm text-slate-600 font-medium">Kayıtlı Poliçe Yok</p>
                    <p className="text-xs text-slate-400 mt-1">Sistemde bu profile bağlı herhangi bir poliçe bulunamadı.</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="calls" className="outline-none">
              <div className="space-y-4 mt-4">
                {/* Add Call Note Form */}
                <Card className="rounded-xl border-slate-200/60 shadow-sm overflow-hidden">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <textarea
                          className="w-full border border-slate-200 rounded-lg p-2.5 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-stone-500 dark:bg-slate-800 dark:border-slate-700"
                          rows={2}
                          placeholder="Arama notu ekleyin... (Örn: Kasko yenilemesi hakkında görüşüldü)"
                          value={callNote}
                          onChange={(e) => setCallNote(e.target.value)}
                        />
                      </div>
                      <Button
                        size="sm"
                        className="h-9 mt-1"
                        disabled={!callNote.trim() || callLoading}
                        onClick={async () => {
                          if (!callNote.trim()) return;
                          setCallLoading(true);
                          try {
                            const now = new Date();
                            const dateStr = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
                            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                            await addCallLog({
                              customerId: customer.id,
                              customerName: customer.name,
                              note: callNote.trim(),
                              date: dateStr,
                              time: timeStr,
                            });
                            setCallNote("");
                            toast.success("Arama notu kaydedildi.");
                          } catch (e: any) {
                            toast.error("Hata: " + e.message);
                          } finally {
                            setCallLoading(false);
                          }
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Call Log List */}
                {callLogs.length > 0 ? (
                  callLogs.map((log: any) => (
                    <div key={log.id} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 rounded-xl shadow-sm">
                      <div className="h-8 w-8 rounded-full bg-stone-100 dark:bg-stone-900 flex items-center justify-center shrink-0 mt-0.5">
                        <PhoneCall className="h-4 w-4 text-stone-700" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 dark:text-slate-300">{log.note}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{log.date} - {log.time}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-slate-400 hover:text-rose-500 shrink-0"
                        onClick={async () => {
                          try {
                            await deleteCallLog(log.id);
                            toast.success("Arama notu silindi.");
                          } catch (e: any) {
                            toast.error("Hata: " + e.message);
                          }
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 rounded-xl shadow-sm">
                    <PhoneCall className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Arama Kaydı Yok</p>
                    <p className="text-xs text-slate-400 mt-1">Yukarıdaki kutuya arama notu yazarak kayıt oluşturun.</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="finance" className="outline-none space-y-4">
              {/* Bakiye özeti */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card className="p-4 border-slate-200/60 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-rose-50 rounded-lg flex items-center justify-center shrink-0">
                      <CreditCard className="h-5 w-5 text-rose-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Açık Borç (Bakiye)</p>
                      <p className="text-xl font-bold text-rose-600">{canViewFinancialFields ? formatCurrency(totalOpenDebt) : "••••••"}</p>
                    </div>
                  </div>
                </Card>
                <Card className="p-4 border-slate-200/60 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Toplam Tahsilat</p>
                      <p className="text-xl font-bold text-emerald-600">{canViewFinancialFields ? formatCurrency(totalPaidDebt) : "••••••"}</p>
                    </div>
                  </div>
                </Card>
                <Card className="p-4 border-slate-200/60 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Toplam Borç Kaydı</p>
                      <p className="text-xl font-bold text-slate-800">{debts.length}</p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Yeni borç ekleme */}
              {canViewFinancialFields && (
              <Card className="border-slate-200/60 shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <Plus className="h-4 w-4 text-stone-700" /> Yeni Cari Borç Ekle
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tutar (₺)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={newDebtAmount}
                        onChange={(e) => setNewDebtAmount(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs">Açıklama</Label>
                      <Input
                        placeholder="Örn: Trafik primi tahsilat bekleniyor"
                        value={newDebtDesc}
                        onChange={(e) => setNewDebtDesc(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Vade</Label>
                      <Input
                        placeholder="GG.AA.YYYY"
                        value={newDebtDueDate}
                        onChange={(e) => setNewDebtDueDate(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                  </div>
                  <Button onClick={handleAddDebt} disabled={addingDebt} className="mt-3 bg-stone-900 hover:bg-stone-800">
                    {addingDebt ? "Ekleniyor..." : "Borcu Kaydet"}
                  </Button>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Eklenen borç &quot;Borç Takibi&quot; sayfasında da listelenir; oradaki tahsilat işlemleri buraya yansır.
                  </p>
                </CardContent>
              </Card>
              )}

              {/* Borç listesi */}
              <Card className="border-slate-200/60 shadow-sm">
                <CardContent className="p-0">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-slate-500" /> Cari Borçlar
                    </h3>
                    <Badge variant="outline" className="text-[10px]">{debts.length} kayıt</Badge>
                  </div>
                  {debts.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-400">
                      Henüz borç kaydı yok.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {debts.map((d: any) => {
                        const isClosed = (d.status || "acik") === "kapali";
                        const remaining = parseFloat(String(d.remainingAmount || d.totalAmount || 0));
                        const isPaying = payingDebtId === d.id;
                        return (
                          <div key={d.id} className={`p-4 ${isClosed ? "bg-emerald-50/30" : ""}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-slate-800 truncate">
                                    {d.description || "Cari borç"}
                                  </span>
                                  <Badge variant="outline" className={isClosed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}>
                                    {isClosed ? "Kapalı" : "Açık"}
                                  </Badge>
                                  {d.policyNo && d.policyNo !== "-" && (
                                    <span className="text-[10px] font-mono text-slate-500">No: {d.policyNo}</span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                                  {d.dueDate && <span><Calendar className="h-3 w-3 inline mr-0.5" />Vade: {d.dueDate}</span>}
                                  <span>Toplam: <span className="font-semibold text-slate-700">{canViewFinancialFields ? formatCurrency(parseFloat(String(d.totalAmount || 0))) : "••••••"}</span></span>
                                  <span>Ödenen: <span className="font-semibold text-emerald-700">{canViewFinancialFields ? formatCurrency(parseFloat(String(d.paidAmount || 0))) : "••••••"}</span></span>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className={`text-base font-bold ${isClosed ? "text-emerald-700" : "text-rose-700"}`}>
                                  {canViewFinancialFields ? formatCurrency(remaining) : "••••••"}
                                </p>
                                <p className="text-[10px] text-slate-400">Kalan</p>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2 items-center">
                              {!isClosed && !isPaying && (
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setPayingDebtId(d.id); setPayAmount(remaining.toFixed(2)); }}>
                                  <CreditCard className="h-3 w-3 mr-1" /> Tahsilat Ekle
                                </Button>
                              )}
                              {isPaying && (
                                <div className="flex flex-wrap items-center gap-2 bg-stone-100 border border-stone-200 rounded-lg p-2 w-full">
                                  <Input
                                    type="number"
                                    step="0.01"
                                    value={payAmount}
                                    onChange={(e) => setPayAmount(e.target.value)}
                                    className="h-8 w-32 bg-white"
                                    placeholder="Tutar"
                                  />
                                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="h-8 border border-slate-200 rounded-md text-sm px-2 bg-white">
                                    <option value="nakit">Nakit</option>
                                    <option value="havale">Havale</option>
                                    <option value="kart">Kart</option>
                                    <option value="diger">Diğer</option>
                                  </select>
                                  <Button size="sm" className="h-8 bg-emerald-600 hover:bg-emerald-700" disabled={paying} onClick={() => handlePayDebt(d)}>
                                    {paying ? "..." : "Kaydet"}
                                  </Button>
                                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setPayingDebtId(null); setPayAmount(""); }}>
                                    Vazgeç
                                  </Button>
                                </div>
                              )}
                              <Button size="sm" variant="ghost" className="h-7 text-rose-600 hover:bg-rose-50 ml-auto" onClick={() => handleDeleteDebt(d)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="assets" className="outline-none">
              <div className="space-y-3 mt-4">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs uppercase font-semibold text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Car className="h-3.5 w-3.5" /> Müşterinin Araçları
                  </span>
                  <Badge variant="outline" className="bg-stone-100 text-stone-900 border-stone-200 text-[11px]">
                    {vehicles.length} araç
                  </Badge>
                </div>
                {vehicles.length > 0 ? (
                  vehicles.map(v => (
                    <Card key={v.id} className="overflow-hidden border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-3">
                            <div className="bg-slate-100 p-2.5 rounded-full text-slate-500">
                              <Car className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800 text-lg">{v.plate}</span>
                              <div className="flex items-center gap-2 mt-1 mb-1.5">
                                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${v.belgeSeriNo ? 'bg-stone-100 text-stone-900 border-stone-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                                  Seri: {v.belgeSeriNo || "Eksik"}
                                </span>
                                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${v.belgeTanzimTarihi ? 'bg-stone-100 text-stone-900 border-stone-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                                  Tanzim: {v.belgeTanzimTarihi || "Eksik"}
                                </span>
                              </div>
                              <span className="text-xs text-muted-foreground">{v.brand} {v.model} ({v.modelYear})</span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2 text-right">
                            <div className="flex gap-1 justify-end">
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-500 hover:text-stone-900" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setEditingVehicle(v); }}>
                                <Edit className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-500 hover:text-red-500" onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setTimeout(async () => {
                                  if(window.confirm("Bu aracı silmek istediğinize emin misiniz?")) {
                                    try {
                                      await deleteVehicle(v.id);
                                      toast.success("Araç başarıyla silindi");
                                    } catch (e: any) {
                                      toast.error("Hata", { description: e.message });
                                    }
                                  }
                                }, 50);
                              }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            <Badge variant="outline" className="bg-slate-50">{v.vehicleType || "Araç"}</Badge>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="h-6 text-[10px] px-2 shadow-sm border-slate-200"
                              onClick={() => {
                                const printWindow = window.open('', '_blank');
                                if (!printWindow) return toast.error("Popup engelleyicisini kapatın.");
                                const html = `
                                  <html>
                                    <head><title>${v.plate} - Ruhsat Bilgileri</title>
                                    <style>body{font-family:sans-serif;padding:30px} table{width:100%;border-collapse:collapse;margin-top:20px} th,td{border:1px solid #ccc;padding:10px}</style></head>
                                    <body>
                                      <h2>${v.plate} Ruhsat Kaydı</h2>
                                      <p><b>Sigortalı:</b> ${customer.name}</p>
                                      <table>
                                        <tr><th>Marka/Model</th><td>${v.brand} ${v.model}</td></tr>
                                        <tr><th>Araç Tipi</th><td>${v.vehicleType || "Belirtilmedi"}</td></tr>
                                        <tr><th>Model Yılı</th><td>${v.modelYear}</td></tr>
                                        <tr><th>Motor No</th><td>${v.engine || "Belirtilmedi"}</td></tr>
                                        <tr><th>Şasi No</th><td>${v.vin || "Belirtilmedi"}</td></tr>
                                        <tr><th>Belge Seri No</th><td>${v.belgeSeriNo || "Belirtilmedi"}</td></tr>
                                      </table>
                                      <script>window.onload=function(){window.print()}</script>
                                    </body>
                                  </html>
                                `;
                                printWindow.document.open();
                                printWindow.document.write(html);
                                printWindow.document.close();
                              }}
                            >
                              <FileText className="w-3 h-3 mr-1" /> Ruhsat Görüntüle / İndir
                            </Button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-4 text-xs bg-slate-50/50 p-2 rounded-md border border-slate-100/50">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-400 font-medium">Motor No</span>
                            <span className="text-slate-700 font-mono">{v.engine || "Belirtilmedi"}</span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-400 font-medium">Şasi No</span>
                            <span className="text-slate-700 font-mono">{v.vin || v.chassis || "Belirtilmedi"}</span>
                          </div>
                          <div className="flex flex-col gap-0.5 mt-1">
                            <span className="text-slate-400 font-medium">Muayene Tarihi</span>
                            <span className="text-slate-700">{v.motDate || "Belirtilmedi"}</span>
                          </div>
                          <div className="flex flex-col gap-0.5 mt-1">
                            <span className="text-slate-400 font-medium">Ruhsat Eki</span>
                            {v.ruhsatPhotoURL ? (
                              <a href={v.ruhsatPhotoURL} target="_blank" rel="noopener noreferrer" className="text-stone-900 font-medium hover:underline">Görüntüle</a>
                            ) : (
                              <span className="text-slate-700">{v.hasRuhsatPhoto ? "Yüklendi" : "Yok"}</span>
                            )}
                          </div>
                        </div>
                        {/* Bu araca ait poliçeler */}
                        {(() => {
                          const vehiclePolicies = policies.filter(p => p.plaka && v.plate && p.plaka.replace(/\s/g,'').toLowerCase() === v.plate.replace(/\s/g,'').toLowerCase());
                          if (vehiclePolicies.length === 0) return null;
                          return (
                            <div className="mt-3 border-t border-slate-100 pt-3">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Bu Araca Ait Poliçeler</span>
                              <div className="space-y-1.5 mt-2">
                                {vehiclePolicies.map(p => (
                                  <div key={p.id} className="flex items-center justify-between p-2 rounded-md bg-stone-100 border border-stone-200 text-xs">
                                    <div className="flex items-center gap-2">
                                      <FileText className="h-3.5 w-3.5 text-stone-700 flex-shrink-0" />
                                      <div className="flex flex-col">
                                        <span className="font-semibold text-slate-700">{p.branch}</span>
                                        <span className="text-[10px] text-slate-500 font-mono">{p.policyNo}</span>
                                      </div>
                                    </div>
                                    <div className="flex flex-col items-end gap-0.5">
                                      <span className="font-bold text-slate-700">{canViewFinancialFields ? p.premium : "••••••"}</span>
                                      <span className="text-[10px] text-slate-400">{p.company} | {p.endDate || p.startDate}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="p-6 text-center bg-white border border-slate-200/60 rounded-xl shadow-sm">
                    <Car className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm text-slate-600 font-medium">Müşteriye Kayıtlı Araç Yok</p>
                    <p className="text-xs text-slate-400 mt-1">Sistemde bu profile bağlı herhangi bir araç bulunamadı.</p>
                  </div>
                )}
              </div>
            </TabsContent>

          </Tabs>
        </div>
      </SheetContent>
      {editingVehicle && (
        <AddVehicleDialog
          open={!!editingVehicle}
          onOpenChange={(open) => { if (!open) setEditingVehicle(null); }}
          customer={customer}
          vehicleToEdit={editingVehicle}
        />
      )}
    </Sheet>
  );
}
