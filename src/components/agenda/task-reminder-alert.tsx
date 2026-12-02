"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BellRing, CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { listenTasks } from "@/lib/firebase/firestore";
import { dueTasks, taskDaysFromToday } from "@/lib/tasks";

function isAdminRole(role?: string | null) {
  return ["Acente Sahibi", "Yönetici", "owner", "admin"].includes(String(role || ""));
}

export function TaskReminderAlert() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [dismissedKey, setDismissedKey] = useState("");

  useEffect(() => listenTasks(setTasks), []);

  const urgentTasks = useMemo(() => dueTasks(tasks).slice(0, 3), [tasks]);
  const today = new Date().toISOString().slice(0, 10);
  const dismissKey = `${today}:${urgentTasks.map((task) => task.id).join(",")}`;

  if (!isAdminRole(user?.role) || urgentTasks.length === 0 || dismissedKey === dismissKey) {
    return null;
  }

  const first = urgentTasks[0];
  const diff = taskDaysFromToday(first);

  return (
    <div className="md:hidden fixed left-3 right-3 bottom-20 z-[60] rounded-xl border border-rose-200 bg-white shadow-xl">
      <div className="flex items-start gap-3 p-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">Bugünün görev uyarısı</p>
            <Badge variant="outline" className="shrink-0 border-rose-200 bg-rose-50 text-rose-700">
              {urgentTasks.length}
            </Badge>
          </div>
          <p className="mt-1 truncate text-xs text-slate-600">
            {diff && diff < 0 ? `${Math.abs(diff)} gün gecikmiş` : "Bugün"}: {first.title}
          </p>
          <Link href="/panel/agenda">
            <Button size="sm" className="mt-2 h-8 rounded-lg">
              <CalendarDays className="h-3.5 w-3.5" /> Ajandaya git
            </Button>
          </Link>
        </div>
        <button
          type="button"
          aria-label="Uyarıyı kapat"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          onClick={() => setDismissedKey(dismissKey)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
