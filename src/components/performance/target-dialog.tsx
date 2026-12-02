"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Target } from "lucide-react";
import { addTarget, updateTarget } from "@/lib/firebase/firestore";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  period: string;          // "YYYY-MM"
  periodLabel: string;     // "Haziran 2026"
  reps: string[];          // temsilci adları
  /** Bu döneme ait mevcut hedef dokümanları (scope agency/rep). */
  existing: any[];
};

function num(v: string): number | null {
  const raw = (v || "").replace(/\./g, "").replace(",", ".").trim();
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

export function TargetDialog({ open, onOpenChange, period, periodLabel, reps, existing }: Props) {
  const [premium, setPremium] = useState("");
  const [policyCount, setPolicyCount] = useState("");
  const [commission, setCommission] = useState("");
  const [repTargets, setRepTargets] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const agency = existing.find((t) => t.scope === "agency");
    setPremium(agency?.premiumTarget != null ? String(agency.premiumTarget) : "");
    setPolicyCount(agency?.policyTarget != null ? String(agency.policyTarget) : "");
    setCommission(agency?.commissionTarget != null ? String(agency.commissionTarget) : "");
    const rt: Record<string, string> = {};
    for (const r of reps) {
      const t = existing.find((x) => x.scope === "rep" && x.repName === r);
      if (t?.premiumTarget != null) rt[r] = String(t.premiumTarget);
    }
    setRepTargets(rt);
  }, [open, existing, reps]);

  async function upsert(match: (t: any) => boolean, payload: any) {
    const found = existing.find(match);
    if (found) await updateTarget(found.id, payload);
    else await addTarget(payload);
  }

  async function handleSave() {
    setSaving(true);
    try {
      // Acente hedefi
      await upsert(
        (t) => t.scope === "agency",
        {
          period, scope: "agency",
          premiumTarget: num(premium),
          policyTarget: num(policyCount),
          commissionTarget: num(commission),
        },
      );
      // Temsilci hedefleri (prim)
      for (const r of reps) {
        const v = num(repTargets[r] ?? "");
        await upsert(
          (t) => t.scope === "rep" && t.repName === r,
          { period, scope: "rep", repName: r, premiumTarget: v },
        );
      }
      toast.success("Hedefler kaydedildi", { description: periodLabel });
      onOpenChange(false);
    } catch (e: any) {
      toast.error("Kaydedilemedi", { description: e?.message || "Bilinmeyen hata" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-stone-700" />
            Hedef Belirle — {periodLabel}
          </DialogTitle>
          <DialogDescription>
            Bu dönem için acente geneli ve temsilci bazlı satış hedeflerini girin. Boş bırakılan alanlar için hedef belirlenmez.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Acente hedefleri */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <h4 className="text-sm font-semibold text-slate-800">Acente Geneli Hedefler</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">Prim Hedefi (₺)</Label>
                <Input value={premium} onChange={(e) => setPremium(e.target.value)} placeholder="0" inputMode="decimal" className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">Poliçe Adedi</Label>
                <Input value={policyCount} onChange={(e) => setPolicyCount(e.target.value)} placeholder="0" inputMode="numeric" className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">Komisyon (₺)</Label>
                <Input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0" inputMode="decimal" className="bg-white" />
              </div>
            </div>
          </div>

          {/* Temsilci hedefleri */}
          {reps.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-800">Temsilci Prim Hedefleri (₺)</h4>
              <div className="space-y-2">
                {reps.map((r) => (
                  <div key={r} className="flex items-center gap-3">
                    <Label className="flex-1 truncate text-sm text-slate-600" title={r}>{r}</Label>
                    <Input
                      value={repTargets[r] ?? ""}
                      onChange={(e) => setRepTargets((p) => ({ ...p, [r]: e.target.value }))}
                      placeholder="0" inputMode="decimal" className="w-40 bg-slate-50"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Vazgeç</Button>
          <Button onClick={handleSave} disabled={saving} className="shadow-sm">
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
