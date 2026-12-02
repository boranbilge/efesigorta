"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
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
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { addVehicle, updateVehicle, uploadRuhsatPhoto } from "@/lib/firebase/firestore";

interface AddVehicleDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  customer?: any;
  vehicleToEdit?: any;
}

function isoToDot(val: string): string {
  if (!val) return "";
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return val; // already dd.MM.yyyy or other
}

export function AddVehicleDialog({ open = false, onOpenChange, customer, vehicleToEdit }: AddVehicleDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [belgeTanzimTarihi, setBelgeTanzimTarihi] = useState(isoToDot(vehicleToEdit?.belgeTanzimTarihi || ""));
  const [motDate, setMotDate] = useState(isoToDot(vehicleToEdit?.motDate || ""));
  const isControlled = onOpenChange !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange : setInternalOpen;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const ruhsatFile = (formData.get("ruhsat_photo") as File | null);
    const hasNewFile = ruhsatFile && ruhsatFile.size > 0;

    const data: any = {
      customerId: customer?.id || "Bilinmiyor",
      customerName: customer?.name || "Bilinmiyor",
      plate: formData.get("plate"),
      modelYear: formData.get("model_year"),
      brand: formData.get("brand"),
      model: formData.get("model"),
      vin: formData.get("vin") || "",
      belgeSeriNo: formData.get("belge_serino") || "",
      belgeTanzimTarihi: belgeTanzimTarihi,
      engine: formData.get("engine") || "",
      vehicleType: formData.get("vehicle_type") || "Otomobil",
      motDate: motDate,
      hasRuhsatPhoto: hasNewFile ? true : (vehicleToEdit?.hasRuhsatPhoto || false),
      ruhsatPhotoURL: vehicleToEdit?.ruhsatPhotoURL || "",
      notes: formData.get("notes") || "",
    };

    try {
      if (vehicleToEdit) {
         // Upload new photo if selected
         if (hasNewFile) {
           setUploadProgress("Fotoğraf yükleniyor...");
           const url = await uploadRuhsatPhoto(vehicleToEdit.id, ruhsatFile);
           data.ruhsatPhotoURL = url;
           data.hasRuhsatPhoto = true;
         }
         await updateVehicle(vehicleToEdit.id, data);
         toast.success("Araç güncellendi", { description: "Araç bilgileri başarıyla güncellendi." });
      } else {
         const docRef = await addVehicle(data);
         // Upload photo after creating vehicle to get the ID
         if (hasNewFile) {
           setUploadProgress("Fotoğraf yükleniyor...");
           const url = await uploadRuhsatPhoto(docRef.id, ruhsatFile);
           await updateVehicle(docRef.id, { ruhsatPhotoURL: url, hasRuhsatPhoto: true });
         }
         toast.success("Araç başarıyla kaydedildi", {
           description: `${customer?.name || 'Müşteri'} profiline yeni araç eklendi.`
         });
      }
      setDialogOpen(false);
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
      setUploadProgress("");
    }
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{vehicleToEdit ? "Araç Düzenle" : "Müşteriye Araç Ekle"}</DialogTitle>
          <DialogDescription>
            {customer ? <span className="font-semibold text-stone-900">{customer.name}</span> : "Müşteri"} için {vehicleToEdit ? "araç kayıtlarını güncelleyin." : "yeni bir araç kaydı oluşturun."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="plate">Plaka</Label>
              <Input name="plate" id="plate" defaultValue={vehicleToEdit?.plate || ""} placeholder="Örn: 34ABC123" required />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="model_year">Model Yılı</Label>
              <Input name="model_year" id="model_year" defaultValue={vehicleToEdit?.modelYear || ""} type="number" placeholder="Örn: 2023" required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="brand">Marka</Label>
              <Input name="brand" id="brand" defaultValue={vehicleToEdit?.brand || ""} placeholder="Örn: Volkswagen" required />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="model">Model</Label>
              <Input name="model" id="model" defaultValue={vehicleToEdit?.model || ""} placeholder="Örn: Passat 1.5 TSI" required />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="vehicle_type">Araç Cinsi</Label>
            <Select name="vehicle_type" defaultValue={vehicleToEdit?.vehicleType || "Otomobil"}>
              <SelectTrigger id="vehicle_type" className="bg-white dark:bg-slate-800">
                <SelectValue placeholder="Araç Cinsi Seçin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="01_otomobil">01 OTOMOBİL</SelectItem>
                <SelectItem value="02_taksi">02 TAKSİ</SelectItem>
                <SelectItem value="03_minibus">03 MİNİBÜS (SÜRÜCÜ DAHİL 9-15...)</SelectItem>
                <SelectItem value="04_otobus_16_30">04 OTOBÜS (SÜRÜCÜ DAHİL 16-30...)</SelectItem>
                <SelectItem value="04_otobus_ayakta">04 OTOBÜS (AYAKTA SÜRÜCÜ DAHİL...)</SelectItem>
                <SelectItem value="05_otobus_30ust">05 OTOBÜS (SÜRÜCÜ DAHİL 30 VE Ü...)</SelectItem>
                <SelectItem value="06_kamyonet">06 KAMYONET</SelectItem>
                <SelectItem value="06_kk_kamyonet">06 K.K.KAMYONET</SelectItem>
                <SelectItem value="07_kamyon">07 KAMYON</SelectItem>
                <SelectItem value="07_kk_kamyon">07 K.K.KAMYON</SelectItem>
                <SelectItem value="08_is_makinesi">08 İŞ MAKİNESİ</SelectItem>
                <SelectItem value="09_traktor">09 TRAKTÖR</SelectItem>
                <SelectItem value="10_romork">10 RÖMORK</SelectItem>
                <SelectItem value="11_motosiklet">11 MOTOSİKLET VE YÜK MOTOSİKLET</SelectItem>
                <SelectItem value="12_tanker">12 TANKER</SelectItem>
                <SelectItem value="13_cekici">13 ÇEKİCİ</SelectItem>
                <SelectItem value="14_ozel_amacli">14 ÖZEL AMAÇLI TAŞIT</SelectItem>
                <SelectItem value="16_dolmus">16 DOLMUŞ (SÜRÜCÜ DAHİL 5-8 KO...)</SelectItem>
                <SelectItem value="17_minibus_dolmus">17 MİNİBÜS DOLMUŞ (SÜRÜCÜ DAH...)</SelectItem>
                <SelectItem value="18_otobus_dolmus">18 OTOBÜS-DOLMUŞ / HATLI</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="engine">Motor Numarası</Label>
            <Input name="engine" id="engine" defaultValue={vehicleToEdit?.engine || ""} placeholder="Motor numarası" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="vin">Şasi Numarası (VIN)</Label>
            <Input name="vin" id="vin" defaultValue={vehicleToEdit?.vin || ""} placeholder="17 haneli şasi numarası" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="belge_serino">Belge Seri No / ASBİS</Label>
              <Input name="belge_serino" id="belge_serino" defaultValue={vehicleToEdit?.belgeSeriNo || ""} placeholder="Örn: AB123456" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="belge_tanzim_tarihi">Belge Tanzim Tarihi</Label>
              <DateInput id="belge_tanzim_tarihi" value={belgeTanzimTarihi} onChange={setBelgeTanzimTarihi} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mot_date">Muayene Tarihi</Label>
            <DateInput id="mot_date" value={motDate} onChange={setMotDate} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ruhsat_photo">Ruhsat Fotoğrafı</Label>
            {vehicleToEdit?.ruhsatPhotoURL && (
              <div className="flex items-center gap-2 text-xs bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-md border border-emerald-200">
                <span>Mevcut fotoğraf yüklü.</span>
                <a href={vehicleToEdit.ruhsatPhotoURL} target="_blank" rel="noopener noreferrer" className="underline font-medium">Görüntüle</a>
              </div>
            )}
            <Input name="ruhsat_photo" id="ruhsat_photo" type="file" accept="image/*,application/pdf" className="cursor-pointer file:cursor-pointer" />
            <p className="text-[10px] text-muted-foreground mt-0.5">Görsel (.png, .jpg) veya PDF. {vehicleToEdit?.ruhsatPhotoURL ? "Yeni dosya seçerseniz eskisi değişir." : ""}</p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="notes">Araç Notları</Label>
            <Textarea name="notes" id="notes" defaultValue={vehicleToEdit?.notes || ""} placeholder="Hasar geçmişi, ekstra donanım vs." className="resize-none" />
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-slate-900 text-white" disabled={loading}>
              {loading ? (uploadProgress || "Kaydediliyor...") : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
