"use client";

import { useState, useEffect, useMemo } from "react";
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
import { toast } from "sonner";
import { Search, Users, Trash2 } from "lucide-react";
import {
  addVehicleGroup,
  updateVehicleGroup,
  deleteVehicleGroup,
  updateCustomer,
} from "@/lib/firebase/firestore";

interface FleetGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupToEdit?: any;
  customers: any[];
  vehicles: any[];
}

export function FleetGroupDialog({
  open,
  onOpenChange,
  groupToEdit,
  customers,
  vehicles,
}: FleetGroupDialogProps) {
  const isEditing = !!groupToEdit?.id;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) {
      if (isEditing) {
        setName(groupToEdit.name || "");
        setDescription(groupToEdit.description || "");
        const memberIdSet = new Set<string>(
          customers
            .filter((c) => c.groupId === groupToEdit.id)
            .map((c) => c.id)
        );
        setMemberIds(memberIdSet);
      } else {
        setName("");
        setDescription("");
        setMemberIds(new Set());
      }
      setSearch("");
    }
  }, [open, groupToEdit?.id, customers, isEditing]);

  const vehicleCountByCustomer = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of vehicles) {
      if (!v.customerId) continue;
      map.set(v.customerId, (map.get(v.customerId) || 0) + 1);
    }
    return map;
  }, [vehicles]);

  const filteredCustomers = useMemo(() => {
    const s = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        const inThisGroup = isEditing && c.groupId === groupToEdit?.id;
        const inOtherGroup = c.groupId && c.groupId !== groupToEdit?.id;
        if (inOtherGroup) return false;
        if (!s) return true;
        return (
          c.name?.toLowerCase().includes(s) ||
          c.tcVkn?.toString().includes(s) ||
          c.phone?.includes(s)
        );
      })
      .sort((a, b) => {
        const va = vehicleCountByCustomer.get(a.id) || 0;
        const vb = vehicleCountByCustomer.get(b.id) || 0;
        return vb - va;
      });
  }, [customers, search, isEditing, groupToEdit?.id, vehicleCountByCustomer]);

  const toggleMember = (id: string) => {
    setMemberIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Grup adı zorunlu.");
      return;
    }
    setLoading(true);
    try {
      let groupId: string;
      if (isEditing) {
        await updateVehicleGroup(groupToEdit.id, {
          name: name.trim(),
          description: description.trim(),
        });
        groupId = groupToEdit.id;
      } else {
        const ref = await addVehicleGroup({
          name: name.trim(),
          description: description.trim(),
        });
        groupId = ref.id;
      }

      // Üye ataması: seçili müşteriler bu gruba; daha önce gruptaydı ama artık yoksa serbest bırak.
      const previousMembers = isEditing
        ? new Set(customers.filter((c) => c.groupId === groupToEdit.id).map((c) => c.id))
        : new Set<string>();

      const updates: Promise<any>[] = [];
      memberIds.forEach((cid) => {
        if (!previousMembers.has(cid)) {
          updates.push(updateCustomer(cid, { groupId }));
        }
      });
      previousMembers.forEach((cid) => {
        if (!memberIds.has(cid)) {
          updates.push(updateCustomer(cid, { groupId: null }));
        }
      });

      await Promise.all(updates);
      toast.success(isEditing ? "Grup güncellendi." : "Grup oluşturuldu.");
      onOpenChange(false);
    } catch (err: any) {
      toast.error("Hata: " + (err?.message || "bilinmeyen"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing) return;
    if (!confirm("Bu grubu silmek istiyor musunuz? Üyeler serbest bırakılacak.")) return;
    setDeleting(true);
    try {
      const previousMembers = customers.filter((c) => c.groupId === groupToEdit.id);
      await Promise.all(
        previousMembers.map((c) => updateCustomer(c.id, { groupId: null }))
      );
      await deleteVehicleGroup(groupToEdit.id);
      toast.success("Grup silindi.");
      onOpenChange(false);
    } catch (err: any) {
      toast.error("Silinemedi: " + (err?.message || "bilinmeyen"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-stone-700" />
            {isEditing ? "Filo Grubunu Düzenle" : "Yeni Filo Grubu"}
          </DialogTitle>
          <DialogDescription>
            Grup adı verin ve gruba dahil edilecek müşterileri seçin. Bir müşterinin tüm araçları bu gruba dahil olur.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="group_name">Grup Adı *</Label>
              <Input
                id="group_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: BODRUM MY TURİZM"
                required
                className="bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="group_desc">Açıklama (opsiyonel)</Label>
              <Input
                id="group_desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notlar..."
                className="bg-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Üye Müşteriler</Label>
              <span className="text-xs text-slate-500">{memberIds.size} müşteri seçildi</span>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="İsim, TC veya telefon ile ara..."
                className="pl-8 bg-white"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="border border-slate-200 rounded-lg max-h-[260px] overflow-y-auto bg-slate-50/50">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((c) => {
                  const checked = memberIds.has(c.id);
                  const vCount = vehicleCountByCustomer.get(c.id) || 0;
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-3 px-3 py-2 cursor-pointer border-b border-slate-100 last:border-b-0 hover:bg-white ${
                        checked ? "bg-stone-100" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(c.id)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-slate-800 truncate">{c.name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          {c.type && <span>{c.type}</span>}
                          {c.phone && <span>· {c.phone}</span>}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded shrink-0">
                        {vCount} araç
                      </span>
                    </label>
                  );
                })
              ) : (
                <div className="text-center text-sm text-slate-400 py-6">
                  Arama kriterine uyan veya boşta müşteri yok.
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Başka bir grupta olan müşteriler bu listede görünmez. Önce o gruptan çıkarın.
            </p>
          </div>

          <DialogFooter className="mt-2 flex flex-col sm:flex-row gap-2">
            {isEditing && (
              <Button
                type="button"
                variant="outline"
                className="border-rose-200 text-rose-700 hover:bg-rose-50 sm:mr-auto"
                onClick={handleDelete}
                disabled={deleting || loading}
              >
                <Trash2 className="w-4 h-4 mr-1" />
                {deleting ? "Siliniyor..." : "Grubu Sil"}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              İptal
            </Button>
            <Button type="submit" className="bg-stone-900 hover:bg-stone-800 text-white" disabled={loading}>
              {loading ? "Kaydediliyor..." : isEditing ? "Değişiklikleri Kaydet" : "Grup Oluştur"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
