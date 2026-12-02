"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { addTransaction } from "@/lib/firebase/firestore";
import { Coins } from "lucide-react";

interface AddIncomeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const INCOME_CATEGORIES = [
  { value: "hasar_nakit", label: "Hasar Dosyası Nakit Komisyon" },
  { value: "kira_geliri", label: "Kira Geliri" },
  { value: "faiz_geliri", label: "Banka Faiz/Yatırım Geliri" },
  { value: "reklam_geliri", label: "Reklam / Pazarlama Geliri" },
  { value: "diger_gelir", label: "Diğer Gelir" },
];

const EXPENSE_CATEGORIES = [
  { value: "ofis_gider", label: "Ofis Gideri (Kira/Fatura)" },
  { value: "maas", label: "Maaş Ödemesi" },
  { value: "vergi_sgk", label: "Vergi / SGK" },
  { value: "reklam_gider", label: "Reklam / Pazarlama Gideri" },
  { value: "ulasim", label: "Ulaşım / Akaryakıt" },
  { value: "diger_gider", label: "Diğer Gider" },
];

export function AddIncomeDialog({ open, onOpenChange }: AddIncomeDialogProps) {
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState("gelir");
  const [category, setCategory] = useState("hasar_nakit");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  });

  const categoryList = type === "gelir" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const amountVal = formData.get("amount")?.toString() || "0";
    const amountNum = parseFloat(amountVal.replace(/[^0-9.]/g, ""));
    
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error("Geçerli bir tutar giriniz.");
      setLoading(false);
      return;
    }

    const data = {
      type: type,
      amount: amountNum,
      category,
      description: formData.get("description") || "",
      date: date || new Date().toISOString().split("T")[0],
      source: "Manuel Giriş"
    };

    try {
      await addTransaction(data);
      toast.success(type === "gelir" ? "Ek Gelir Başarıyla Kaydedildi!" : "Gider Başarıyla Kaydedildi!");
      onOpenChange(false);
    } catch (error: any) {
      toast.error("Kayıt Hatası", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-amber-500" />
            Ek Gelir / Gider Ekle
          </DialogTitle>
          <DialogDescription>
             Hasar dosyasından alınan komisyonlar veya ofis harcamaları gibi kasa hareketlerini buraya girebilirsiniz.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">İşlem Yönü</Label>
              <Select
                value={type}
                onValueChange={(val) => {
                  const next = val || "gelir";
                  setType(next);
                  setCategory(next === "gelir" ? "hasar_nakit" : "ofis_gider");
                }}
                name="type"
              >
                <SelectTrigger id="type" className="bg-white border-slate-200">
                  <SelectValue placeholder="Seçim yapın" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gelir">Gelir (Kasaya Giriş)</SelectItem>
                  <SelectItem value="gider">Gider (Kasadan Çıkış)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Tutar (₺)</Label>
              <Input name="amount" id="amount" type="number" step="0.01" placeholder="Örn: 5000" required className="border-slate-200" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Kategori</Label>
            <Select value={category} onValueChange={(val) => val && setCategory(val)} name="category">
              <SelectTrigger id="category" className="bg-white border-slate-200">
                <SelectValue placeholder="Kategori seçin" />
              </SelectTrigger>
              <SelectContent>
                {categoryList.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Açıklama</Label>
            <Input name="description" id="description" placeholder="Örn: Hasar Dosyasından Gelen Nakit" required className="border-slate-200" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">İşlem Tarihi</Label>
            <DateInput id="date" value={date} onChange={setDate} required className="border-slate-200" />
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              İptal
            </Button>
            <Button type="submit" disabled={loading} className="bg-amber-500 hover:bg-amber-600 text-white">
              {loading ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
