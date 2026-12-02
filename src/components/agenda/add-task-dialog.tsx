"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { addAuditLog, addNotificationJob, addTask, updateTask } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";

interface AddTaskDialogProps {
  editTask?: any | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultDate?: string;
  hideTrigger?: boolean;
}

export function AddTaskDialog({ editTask, open: controlledOpen, onOpenChange, defaultDate, hideTrigger }: AddTaskDialogProps) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const [type, setType] = useState("diger");
  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState("normal");
  const [taskTime, setTaskTime] = useState("10:00");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("Bekliyor");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderLead, setReminderLead] = useState("0");
  const [loading, setLoading] = useState(false);
  const [taskDate, setTaskDate] = useState(() => {
    if (defaultDate) return defaultDate;
    const d = new Date();
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  });

  useEffect(() => {
    if (editTask) {
      setType(editTask.taskType || "diger");
      setTitle(editTask.title || "");
      setUrgency((editTask.urgency || "normal").toLowerCase());
      setStatus(editTask.status || "Bekliyor");
      setNotes(editTask.notes || "");
      setReminderEnabled(editTask.reminderEnabled !== false);
      setReminderLead(String(editTask.reminderLeadMinutes ?? 0));
      if (editTask.time) {
        const parts = String(editTask.time).split(" ");
        if (parts[0]) setTaskDate(parts[0]);
        if (parts[1]) setTaskTime(parts[1]);
      }
    } else if (defaultDate) {
      setTaskDate(defaultDate);
    } else if (!open) {
      setReminderEnabled(true);
      setReminderLead("0");
    }
  }, [editTask, defaultDate, open]);

  const urgencyLabels: Record<string, string> = {
    dusuk: "Düşük",
    normal: "Normal",
    yuksek: "Yüksek",
    kritik: "Kritik",
  };

  const typeLabels: Record<string, string> = {
    yenileme: "Yenileme",
    tahsilat: "Tahsilat",
    toplanti: "Toplantı",
    police: "Poliçe",
    diger: "Görev",
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const displayTime = `${taskDate}${taskTime ? ` ${taskTime}` : ""}`.trim();
    const reminderLeadMinutes = Number(reminderLead) || 0;

    const data: any = {
      taskType: type,
      type: typeLabels[type] || "Görev",
      title,
      time: displayTime,
      urgency: urgencyLabels[urgency] || "Normal",
      status,
      notes,
      dueDate: taskDate,
      reminderEnabled,
      reminderLeadMinutes,
      reminderStatus: reminderEnabled ? "Kuyrukta" : "Kapalı",
      assignee: user?.name || "",
    };

    try {
      if (editTask?.id) {
        await updateTask(editTask.id, data);
        await addAuditLog({
          action: "Görev güncellendi",
          entityType: "tasks",
          entityId: editTask.id,
          actorId: user?.id || user?.uid || "demo",
          actorName: user?.name || "Sistem",
          details: `${title} görevi ${displayTime} için güncellendi.`,
        });
        toast.success("Görev güncellendi.");
      } else {
        const ref = await addTask(data);
        if (reminderEnabled) {
          await addNotificationJob({
            title: `Görev hatırlatma: ${title}`,
            channel: "Panel/Mobil",
            trigger: "Görev zamanı",
            relatedType: "task",
            relatedId: ref.id,
            scheduledAt: displayTime,
            status: "Kuyrukta",
            retryCount: 0,
            ownerName: user?.name || "Admin",
            body: notes || `${typeLabels[type] || "Görev"} için ajanda hatırlatması.`,
          });
        }
        await addAuditLog({
          action: "Görev oluşturuldu",
          entityType: "tasks",
          entityId: ref.id,
          actorId: user?.id || user?.uid || "demo",
          actorName: user?.name || "Sistem",
          details: `${title} görevi ${displayTime} için oluşturuldu${reminderEnabled ? " ve bildirim kuyruğuna alındı" : ""}.`,
        });
        toast.success("Yeni görev eklendi.");
      }
      setOpen(false);
      setTitle("");
      setNotes("");
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && !editTask && (
        <DialogTrigger render={<Button size="sm" className="rounded-full shadow-md bg-slate-900 hover:bg-slate-800 text-white" />}>
          <Plus className="w-4 h-4 mr-1" />
          Yeni Görev
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{editTask ? "Görevi Düzenle" : "Yeni Görev Oluştur"}</DialogTitle>
          <DialogDescription>
            {editTask ? "Görev bilgilerini güncelleyin." : "Ajandanıza yeni bir görev ekleyin."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Görev Tipi</Label>
            <Select value={type} onValueChange={(v) => v && setType(v)} required>
              <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="yenileme">Yenileme Taraması</SelectItem>
                <SelectItem value="tahsilat">Tahsilat / Ödeme Hatırlatması</SelectItem>
                <SelectItem value="toplanti">Toplantı / Görüşme</SelectItem>
                <SelectItem value="police">Poliçe Kesimi / Teslimi</SelectItem>
                <SelectItem value="diger">Diğer</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task_title">Başlık / Açıklama</Label>
            <Input id="task_title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn: Ahmet Yılmaz Kasko Yenileme" required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="task_date">Tarih</Label>
              <DateInput id="task_date" value={taskDate} onChange={setTaskDate} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task_time">Saat</Label>
              <Input id="task_time" type="time" value={taskTime} onChange={(e) => setTaskTime(e.target.value)} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Öncelik</Label>
              <Select value={urgency} onValueChange={(v) => v && setUrgency(v)} required>
                <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dusuk">Düşük</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="yuksek">Yüksek</SelectItem>
                  <SelectItem value="kritik">Kritik</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Durum</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v)} required>
                <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bekliyor">Bekliyor</SelectItem>
                  <SelectItem value="Devam Ediyor">Devam Ediyor</SelectItem>
                  <SelectItem value="Tamamlandı">Tamamlandı</SelectItem>
                  <SelectItem value="İptal">İptal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task_notes">Ek Notlar</Label>
            <Textarea id="task_notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Görev ile ilgili detaylı notlar..." className="resize-none" />
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3 sm:grid-cols-[1fr_150px]">
            <label className="flex items-start gap-2 text-sm text-amber-950">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="block font-semibold">Panel ve mobil admin uyarısı oluştur</span>
                <span className="text-xs text-amber-800">Görev günü geldiğinde ana panelde ve mobilde öne çıkar.</span>
              </span>
            </label>
            <Select value={reminderLead} onValueChange={(v) => v && setReminderLead(v)} disabled={!reminderEnabled}>
              <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Görev saatinde</SelectItem>
                <SelectItem value="15">15 dk önce</SelectItem>
                <SelectItem value="60">1 saat önce</SelectItem>
                <SelectItem value="1440">1 gün önce</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-stone-900 hover:bg-stone-800" disabled={loading}>
              {loading ? "Kaydediliyor..." : editTask ? "Güncelle" : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
