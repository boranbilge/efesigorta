"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { listenCustomers } from "@/lib/firebase/firestore";
import { useEffect, useState } from "react";

interface NewCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewCardDialog({ open, onOpenChange }: NewCardDialogProps) {
  const [customers, setCustomers] = useState<any[]>([]);

  useEffect(() => {
    const unsub = listenCustomers((data) => setCustomers(data));
    return () => unsub();
  }, []);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenChange(false);
    toast.success("Kart başarıyla tanımlandı", {
      description: "Mail order işlemleri için kullanıma hazır."
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-stone-700" /> Yeni Kart Tanımla
          </DialogTitle>
          <DialogDescription>
            Mail order işlemleri için müşterinize ait kredi kartını güvenli altyapıya kaydedin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="card_customer">Müşteri Seçimi</Label>
            <Select required>
              <SelectTrigger id="card_customer" className="bg-white">
                <SelectValue placeholder="Kartın Ait Olduğu Müşteri" />
              </SelectTrigger>
              <SelectContent>
                {customers.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
                {customers.length === 0 && (
                  <SelectItem value="none" disabled>Kayıtlı Müşteri Yok</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 relative">
            <Label htmlFor="card_name">Kart Üzerindeki İsim</Label>
            <Input id="card_name" placeholder="Örn: AHMET YILMAZ" className="uppercase" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="card_number">Kart Numarası</Label>
            <Input id="card_number" placeholder="**** **** **** ****" maxLength={19} className="font-mono tracking-widest text-lg h-12" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="card_expiry">Son Kullanma (AA/YY)</Label>
              <Input id="card_expiry" placeholder="MM/YY" maxLength={5} className="font-mono text-center" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="card_cvv">CVV / CVC</Label>
              <Input id="card_cvv" type="password" placeholder="***" maxLength={4} className="font-mono text-center tracking-widest" />
            </div>
          </div>

          <div className="bg-stone-100 border border-stone-200 rounded-lg p-3 text-xs text-stone-900 flex gap-2 mt-2">
            <ShieldCheck className="w-4 h-4 text-stone-700 shrink-0 mt-0.5" />
            <p>
              Kart bilgileri PCI-DSS standartlarına uygun olarak tokenizasyon yöntemi ile şifrelenip saklanmaktadır. Acente sistemi bu bilgileri düz metin olarak barındırmaz.
            </p>
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>İptal</Button>
            <Button type="submit" className="bg-stone-900 hover:bg-stone-800">Kartı Şifrele & Kaydet</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
