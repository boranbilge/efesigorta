"use client";

import { useEffect, useState } from "react";
import { Check, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BRAND } from "@/config/brand";

const groups = ["Genel", "Finans", "Otomasyon & Portal", "Diğer"];

export function SidebarPreferences() {
  const [collapsed, setCollapsed] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(`${BRAND.slug}-sidebar-collapsed`) === "1");
    const saved = window.localStorage.getItem(`${BRAND.slug}-sidebar-groups`);
    setClosedGroups(saved ? JSON.parse(saved) : []);
  }, []);

  const save = (nextCollapsed: boolean, nextGroups: string[]) => {
    setCollapsed(nextCollapsed);
    setClosedGroups(nextGroups);
    window.localStorage.setItem(`${BRAND.slug}-sidebar-collapsed`, nextCollapsed ? "1" : "0");
    window.localStorage.setItem(`${BRAND.slug}-sidebar-groups`, JSON.stringify(nextGroups));
    window.dispatchEvent(new Event(`${BRAND.slug}-sidebar-preferences`));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sol menü görünümü</CardTitle>
        <CardDescription>Menünün genişliğini ve kategori gruplarının açık/kapalı durumunu bu tarayıcı için kaydedin.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <div>
            <p className="font-medium text-slate-900">Kompakt menü</p>
            <p className="text-sm text-slate-500">Yalnızca ikonları göstererek daha geniş çalışma alanı sağlar.</p>
          </div>
          <Button variant="outline" onClick={() => save(!collapsed, closedGroups)}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {collapsed ? "Geniş menüye geç" : "Kompakt menüye geç"}
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {groups.map((group) => {
            const isOpen = !closedGroups.includes(group);
            return (
              <button
                key={group}
                type="button"
                onClick={() => save(collapsed, isOpen ? [...closedGroups, group] : closedGroups.filter((item) => item !== group))}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left transition-colors hover:bg-slate-50"
              >
                <span className="font-medium text-slate-800">{group}</span>
                <span className={isOpen ? "text-emerald-600" : "text-slate-400"}>{isOpen ? <Check className="h-4 w-4" /> : "Kapalı"}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
