"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HeartPulse, Plus, Search, Trash2, Edit, Banknote } from "lucide-react";
import { listenLifePolicies, addLifePolicy, updateLifePolicy, deleteLifePolicy, listenCustomers, listenInsuranceCompanies } from "@/lib/firebase/firestore";
import { toast } from "sonner";
import { formatCurrency, formatUSD } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export function HayatBesList() {
  const [policies, setPolicies] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Form state
  const [formType, setFormType] = useState<string>("hayat");
  const [formCustomerId, setFormCustomerId] = useState("");
  const [formStartDate, setFormStartDate] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formMonthlyPayment, setFormMonthlyPayment] = useState("");
  const [formNote, setFormNote] = useState("");

  useEffect(() => {
    const unsub1 = listenLifePolicies((data) => {
      setPolicies(data);
      setIsLoading(false);
    });
    const unsub2 = listenCustomers(setCustomers);
    const unsub3 = listenInsuranceCompanies(setCompanies);
    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  useEffect(() => {
    if (dialogOpen && editItem) {
      setFormType(editItem.type || "hayat");
      setFormCustomerId(editItem.customerId || "");
      setFormStartDate(editItem.startDate || "");
      setFormCompany(editItem.company || "");
      setFormAmount(editItem.amount || "");
      setFormMonthlyPayment(editItem.monthlyPayment || "");
      setFormNote(editItem.note || "");
    } else if (dialogOpen) {
      setFormType("hayat");
      setFormCustomerId("");
      setFormStartDate("");
      setFormCompany("");
      setFormAmount("");
      setFormMonthlyPayment("");
      setFormNote("");
    }
  }, [dialogOpen, editItem]);

  const handleSubmit = async () => {
    if (!formCustomerId) {
      toast.error("Lütfen müşteri seçin.");
      return;
    }
    setLoading(true);
    const customer = customers.find(c => c.id === formCustomerId);
    const data = {
      type: formType,
      customerId: formCustomerId,
      customerName: customer?.name || "Bilinmeyen",
      startDate: formStartDate,
      company: formCompany,
      amount: formAmount,
      monthlyPayment: formMonthlyPayment,
      note: formNote,
    };

    try {
      if (editItem) {
        await updateLifePolicy(editItem.id, data);
        toast.success("Kayıt güncellendi.");
      } else {
        await addLifePolicy(data);
        toast.success("Yeni kayıt eklendi.");
      }
      setDialogOpen(false);
      setEditItem(null);
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bu kaydı silmek istediğinize emin misiniz?")) return;
    try {
      await deleteLifePolicy(id);
      toast.success("Kayıt silindi.");
    } catch (e: any) {
      toast.error("Silinemedi: " + e.message);
    }
  };

  const normType = (t: any) => String(t || "").toLowerCase();
  const custName = (p: any) => p.customerName || p.customer || "";

  const filtered = policies.filter(p => {
    const q = search.toLowerCase();
    return !q || custName(p).toLowerCase().includes(q) || p.company?.toLowerCase().includes(q) || p.type?.toLowerCase().includes(q);
  });

  const totalAmount = filtered.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
  const hayatCount = filtered.filter(p => normType(p.type) === "hayat").length;
  const besCount = filtered.filter(p => normType(p.type) === "bes").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HeartPulse className="h-7 w-7 text-teal-500" />
            Hayat & BES
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Hayat sigortası ve Bireysel Emeklilik kayıtları.</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditItem(null); }}>
          <DialogTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 h-9 px-4 py-2 cursor-pointer">
            <Plus className="mr-1 h-4 w-4" /> Yeni Kayıt
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editItem ? "Kaydı Düzenle" : "Yeni Hayat / BES Kaydı"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Tür</Label>
                <Select value={formType} onValueChange={(v) => v && setFormType(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hayat">Hayat Sigortası</SelectItem>
                    <SelectItem value="bes">Bireysel Emeklilik (BES)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Müşteri</Label>
                <Select value={formCustomerId} onValueChange={(v) => v && setFormCustomerId(v)}>
                  <SelectTrigger><SelectValue placeholder="Müşteri seçin" /></SelectTrigger>
                  <SelectContent>
                    {customers.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Sigorta Şirketi</Label>
                <Select value={formCompany} onValueChange={(v) => v && setFormCompany(v)}>
                  <SelectTrigger><SelectValue placeholder="Şirket seçin" /></SelectTrigger>
                  <SelectContent>
                    {companies.map(c => (
                      <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Başlangıç Tarihi</Label>
                  <DateInput value={formStartDate} onChange={setFormStartDate} />
                </div>
                <div className="space-y-2">
                  <Label>{formType === "bes" ? "Birikim Tutarı (₺)" : "Aylık Ödeme (₺)"}</Label>
                  <Input type="text" value={formAmount} onChange={e => setFormAmount(e.target.value)} placeholder="Örn: 2000" />
                </div>
              </div>
              {formType === "bes" && (
                <div className="space-y-2">
                  <Label>Aylık Ödeme (₺)</Label>
                  <Input type="text" value={formMonthlyPayment} onChange={e => setFormMonthlyPayment(e.target.value)} placeholder="Örn: 500" />
                </div>
              )}
              <div className="space-y-2">
                <Label>Not</Label>
                <Input type="text" value={formNote} onChange={e => setFormNote(e.target.value)} placeholder="Opsiyonel açıklama" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setDialogOpen(false); setEditItem(null); }}>İptal</Button>
              <Button onClick={handleSubmit} disabled={loading}>
                {loading ? "Kaydediliyor..." : editItem ? "Güncelle" : "Kaydet"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="rounded-xl">
              <CardContent className="p-4 flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-6 w-20 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-50 flex items-center justify-center border border-teal-100">
              <HeartPulse className="h-5 w-5 text-teal-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{hayatCount}</p>
              <p className="text-xs text-muted-foreground">Hayat Sigortası</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-stone-100 flex items-center justify-center border border-stone-200">
              <Banknote className="h-5 w-5 text-stone-700" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{besCount}</p>
              <p className="text-xs text-muted-foreground">BES Kayıtları</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100">
              <Banknote className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{formatCurrency(totalAmount)}</p>
              <p className="text-xs text-muted-foreground">Toplam Tutar</p>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Müşteri, şirket ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Table */}
      <Card className="rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Tür</TableHead>
                <TableHead>Müşteri</TableHead>
                <TableHead>Şirket</TableHead>
                <TableHead>Başlangıç</TableHead>
                <TableHead>Aylık Ödeme</TableHead>
                <TableHead>Birikim</TableHead>
                <TableHead>Not</TableHead>
                <TableHead className="text-right">İşlem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={8} className="p-3">
                    <div className="space-y-2">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full rounded-lg" />
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.length > 0 ? filtered.map(p => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Badge variant={normType(p.type) === "bes" ? "default" : "secondary"}>
                      {normType(p.type) === "bes" ? "BES" : "Hayat"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{custName(p) || "-"}</TableCell>
                  <TableCell>{p.company}</TableCell>
                  <TableCell>{p.startDate}</TableCell>
                  <TableCell className="font-semibold">{p.amount ? formatCurrency(parseFloat(p.amount)) : "-"}</TableCell>
                  <TableCell>{normType(p.type) === "bes" && p.monthlyPayment ? formatCurrency(parseFloat(p.monthlyPayment)) : "-"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[150px] truncate">{p.note || "-"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => { setEditItem(p); setDialogOpen(true); }}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700" onClick={() => handleDelete(p.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Henüz kayıt bulunmuyor.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
