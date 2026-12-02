"use client";

import { useState } from "react";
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
import { ShieldCheck, Smartphone, CheckCircle2, RotateCw } from "lucide-react";
import { toast } from "sonner";

interface SecurePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactionInfo: any;
}

export function SecurePaymentDialog({ open, onOpenChange, transactionInfo }: SecurePaymentDialogProps) {
  const [step, setStep] = useState(1);
  const [smsCode, setSmsCode] = useState("");

  const handleStart3D = () => {
    setStep(2);
    toast("Müşteriye 3D Secure SMS'i iletildi.");
  };

  const handleFinish = () => {
    setStep(3);
    setTimeout(() => {
      onOpenChange(false);
      setStep(1);
      setSmsCode("");
      toast.success("Çekim işlemi başarıyla tamamlandı!", {
        description: "Bakiye anında kasanıza yansıdı."
      });
    }, 2000);
  };

  const handleSkip = () => {
    setStep(3);
    setTimeout(() => {
      onOpenChange(false);
      setStep(1);
      setSmsCode("");
      toast.success("Tahsilat ödenmiş olarak işaretlendi.");
    }, 1000);
  };

  if (!transactionInfo) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (step !== 3) onOpenChange(v) }}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Güvenli Çekim (Mail Order / 3D)
          </DialogTitle>
          <DialogDescription>
            Tutar belirtilen kayıtlı karttan veya manuel girilen numaradan çekilecektir.
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-4 pt-4">
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Müşteri</span>
                <span className="font-semibold text-slate-800">{transactionInfo.customer}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Açıklama</span>
                <span className="text-slate-800 truncate pl-4">{transactionInfo.policyNo || "Mail Order Ödemesi"}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Kullanılacak Kart</span>
                <span className="font-mono font-medium text-slate-800">{transactionInfo.cardEnds ? `**** ${transactionInfo.cardEnds}` : "Sistemdeki Kayıtlı Kart"}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 mt-2 flex justify-between items-center">
                <span className="font-semibold text-slate-700">Ödenecek Tutar</span>
                <span className="text-xl font-bold text-emerald-600">{transactionInfo.amount}</span>
              </div>
            </div>

            <DialogFooter className="mt-6 flex-col sm:flex-row gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>İptal</Button>
              <Button type="button" variant="outline" className="border-slate-300" onClick={handleSkip}>
                Kart Olmadan Onayla
              </Button>
              <Button type="button" className="bg-emerald-600 hover:bg-emerald-700" onClick={handleStart3D}>
                3D Secure İsteği Gönder
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 pt-6 pb-2 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mb-2">
              <Smartphone className="h-8 w-8 text-stone-700" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 text-lg">SMS Doğrulaması Bekleniyor</h3>
              <p className="text-sm text-slate-500 mt-1">
                Müşterinin cep telefonuna banka tarafından gönderilen 6 haneli şifreyi girin. (İsteğe bağlı — boş geçilebilir)
              </p>
            </div>
            
            <div className="w-full max-w-[200px] mt-2">
              <Input 
                value={smsCode}
                onChange={(e) => setSmsCode(e.target.value.replace(/[^0-9]/g, ''))}
                maxLength={6}
                placeholder="000000"
                className="text-center text-2xl tracking-[0.5em] font-mono h-14"
                autoFocus
              />
            </div>

            <div className="flex w-full gap-3 mt-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)}>Geri Dön</Button>
              <Button type="button" className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleFinish}>
                Çekimi Tamamla
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 pt-8 pb-4 text-center flex flex-col items-center animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mb-4">
               <CheckCircle2 className="w-12 h-12 text-emerald-500" />
            </div>
            <h3 className="font-bold text-slate-800 text-xl">İşlem Onaylandı!</h3>
            <p className="text-slate-500 text-sm">
              Çekim işlemi başarılı. İlgili tutar müşteri bakiyesinden düşüldü. Bu pencere otomatik olarak kapanacaktır.
            </p>
          </div>
        )}

      </DialogContent>
    </Dialog>
  );
}
