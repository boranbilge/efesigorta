"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listenPolicies } from "@/lib/firebase/firestore";
import { formatTrDate } from "@/lib/utils";
import { isRenewalClosed, renewalDaysLeft } from "@/lib/renewals";

type Renewal = {
  id: string;
  customer: string;
  policyNo: string;
  company: string;
  branch: string;
  endDate: string;
  daysLeft: number;
};

const mockRenewals: Renewal[] = [];

export function UpcomingRenewals() {
  const router = useRouter();
  const [daysFilter, setDaysFilter] = useState("15");
  const [renewals, setRenewals] = useState<Renewal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsub = listenPolicies((data) => {
      const mapped = data.filter((p) => {
        if (p.status === "İptal" || p.type === "iptal" || p.renewalStatus === "İptal") return false;
        return !isRenewalClosed(p);
      }).map(p => {
        const dl = renewalDaysLeft(p);
        return {
          id: p.id,
          customer: p.customer || p.customer_name || "Bilinmiyor",
          policyNo: p.policyNo || p.policyno || "-",
          company: p.company || p.company_name || "-",
          branch: p.branch || "-",
          endDate: formatTrDate(p.endDate),
          daysLeft: dl
        };
      }).filter(r => r.daysLeft >= 0 && r.daysLeft <= parseInt(daysFilter));
      
      setRenewals(mapped);
      setIsLoading(false);
    });
    return () => unsub();
  }, [daysFilter]);

  const filteredRenewals = renewals;

  return (
    <Card className="mt-4 md:mt-6 border-slate-200/60 shadow-sm rounded-2xl">
      <CardHeader className="p-4 sm:p-6 pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <CardTitle className="text-lg font-bold text-slate-800">Yaklaşan Yenilemeler</CardTitle>
          <CardDescription>Önümüzdeki {daysFilter} gün içinde vadesi dolacak poliçeler.</CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <Select value={daysFilter} onValueChange={(v) => v && setDaysFilter(v)}>
            <SelectTrigger className="w-[130px] h-9 bg-white dark:bg-slate-800">
              <SelectValue placeholder="Süre Seçin" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 Gün İçinde</SelectItem>
              <SelectItem value="30">30 Gün İçinde</SelectItem>
              <SelectItem value="60">60 Gün İçinde</SelectItem>
            </SelectContent>
          </Select>
          <Link href="/panel/renewals" className="hidden sm:inline-flex">
            <Button variant="outline" size="sm" className="h-9">Tümünü Gör</Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-medium">Müşteri</th>
                <th className="px-4 py-3 font-medium">Poliçe No & Şirket</th>
                <th className="px-4 py-3 font-medium">Branş</th>
                <th className="px-4 py-3 font-medium">Bitiş Tarihi</th>
                <th className="px-4 py-3 font-medium text-right">Kalan Gün</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRenewals.length > 0 ? (
                filteredRenewals.map((renewal) => (
                  <tr key={renewal.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800 cursor-pointer hover:text-stone-900 transition-colors" onClick={() => router.push("/panel/renewals")}>{renewal.customer}</td>
                    <td className="px-4 py-3 text-slate-600">{renewal.policyNo} <span className="text-muted-foreground text-xs ml-1">({renewal.company})</span></td>
                    <td className="px-4 py-3 text-slate-600">{renewal.branch}</td>
                    <td className="px-4 py-3 text-slate-600">{renewal.endDate}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        renewal.daysLeft <= 15 
                          ? renewal.daysLeft <= 7 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}>
                        {renewal.daysLeft} Gün
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Bu tarih aralığında yenilemesi yaklaşan poliçe bulunmuyor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4 sm:hidden border-t">
          <Link href="/panel/renewals" className="w-full">
            <Button variant="outline" className="w-full">Tüm Yenilemeleri Gör</Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
