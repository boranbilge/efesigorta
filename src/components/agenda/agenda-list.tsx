"use client";

import { useEffect, useMemo, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarDays, PhoneCall, CheckCircle2, AlertCircle, Trash2, Car, Bell, Pencil, ChevronLeft, ChevronRight, StickyNote, List, Plus } from "lucide-react";
import { AddTaskDialog } from "./add-task-dialog";
import { toast } from "sonner";
import { parseTrDate } from "@/lib/utils";
import {
  listenTasks,
  deleteDocument,
  listenCustomers,
  listenAllVehicles,
  listenCalendarNotes,
  addCalendarNote,
  updateCalendarNote,
  deleteCalendarNote,
} from "@/lib/firebase/firestore";
import { monthNamesTR } from "@/lib/commission";

export function AgendaList() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);

  const [editTask, setEditTask] = useState<any | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [addQuickOpen, setAddQuickOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteEditId, setNoteEditId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = listenTasks((data) => {
      setTasks(data);
      setIsLoading(false);
    });
    const unsubC = listenCustomers(setCustomers);
    const unsubV = listenAllVehicles(setVehicles);
    const unsubN = listenCalendarNotes(setNotes);
    return () => { unsubscribe(); unsubC(); unsubV(); unsubN(); };
  }, []);

  const upcomingEvents = useMemo(() => {
    const events: any[] = [];
    const today = new Date();
    customers.forEach((c) => {
      const bd = parseTrDate(c.birthDate);
      if (bd) {
        bd.setFullYear(today.getFullYear());
        if (bd < today && today.getTime() - bd.getTime() > 86400000) {
          bd.setFullYear(today.getFullYear() + 1);
        }
        const diffDays = Math.ceil((bd.getTime() - today.getTime()) / (1000 * 3600 * 24));
        if (diffDays >= 0 && diffDays <= 30) {
          events.push({ id: `b_${c.id}`, title: `${c.name} Doğum Günü`, date: bd, days: diffDays, type: "birthday" });
        }
      }
    });
    vehicles.forEach((v) => {
      const mot = parseTrDate(v.motDate);
      if (mot) {
        const motDay = new Date(mot.getFullYear(), mot.getMonth(), mot.getDate());
        const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const diffDays = Math.round((motDay.getTime() - startOfToday.getTime()) / (1000 * 3600 * 24));
        if (diffDays >= 0 && diffDays <= 30) {
          const owner = customers.find((c) => c.id === v.customerId)?.name || "Müşteri";
          events.push({ id: `m_${v.id}`, title: `${v.plate} (${owner}) Muayene`, date: mot, days: diffDays, type: "mot" });
        }
      }
    });
    return events.sort((a, b) => a.days - b.days).slice(0, 10);
  }, [customers, vehicles]);

  const toDayKey = (d: Date) => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;

  const tasksByDay = useMemo(() => {
    const m: Record<string, any[]> = {};
    tasks.forEach((t) => {
      if (!t.time) return;
      const day = String(t.time).split(" ")[0];
      if (!m[day]) m[day] = [];
      m[day].push(t);
    });
    return m;
  }, [tasks]);

  const notesByDay = useMemo(() => {
    const m: Record<string, any[]> = {};
    notes.forEach((n) => {
      if (!n.dayKey) return;
      if (!m[n.dayKey]) m[n.dayKey] = [];
      m[n.dayKey].push(n);
    });
    return m;
  }, [notes]);

  const calendarGrid = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const firstWeekday = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { day: number | null; key: string | null }[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, key: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(calYear, calMonth, d);
      cells.push({ day: d, key: toDayKey(dt) });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null, key: null });
    return cells;
  }, [calMonth, calYear]);

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(calYear - 1);
    } else {
      setCalMonth(calMonth - 1);
    }
  };
  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(calYear + 1);
    } else {
      setCalMonth(calMonth + 1);
    }
  };

  const openNoteDialog = (dayKey: string, existing?: any) => {
    setSelectedDay(dayKey);
    if (existing) {
      setNoteEditId(existing.id);
      setNoteTitle(existing.title || "");
      setNoteContent(existing.content || "");
    } else {
      setNoteEditId(null);
      setNoteTitle("");
      setNoteContent("");
    }
    setNoteDialogOpen(true);
  };

  const saveNote = async () => {
    if (!selectedDay || !noteContent.trim()) {
      toast.error("Not içeriği boş olamaz.");
      return;
    }
    try {
      if (noteEditId) {
        await updateCalendarNote(noteEditId, { title: noteTitle, content: noteContent });
        toast.success("Not güncellendi.");
      } else {
        await addCalendarNote({ dayKey: selectedDay, title: noteTitle, content: noteContent });
        toast.success("Not eklendi.");
      }
      setNoteDialogOpen(false);
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const todayKey = toDayKey(new Date());
  const selectedDayTasks = selectedDay ? (tasksByDay[selectedDay] || []) : [];
  const selectedDayNotes = selectedDay ? (notesByDay[selectedDay] || []) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Tabs value={viewMode} onValueChange={(v: any) => setViewMode(v)}>
          <TabsList>
            <TabsTrigger value="list"><List className="h-4 w-4 mr-1" /> Liste</TabsTrigger>
            <TabsTrigger value="calendar"><CalendarDays className="h-4 w-4 mr-1" /> Takvim</TabsTrigger>
          </TabsList>
        </Tabs>
        <AddTaskDialog />
      </div>

      {viewMode === "list" && (
        <div className="grid gap-6 md:grid-cols-7">
          <div className="md:col-span-3 space-y-4">
            <Card className="h-full flex flex-col border-slate-200/60 shadow-sm rounded-xl">
              <div className="p-4 sm:p-6 pb-2 border-b border-slate-100 flex flex-col gap-1">
                <h3 className="text-lg font-bold text-slate-800">Önemli Tarihler</h3>
                <p className="text-sm text-muted-foreground">Yaklaşan doğum günleri ve muayene tarihleri.</p>
              </div>
              <CardContent className="p-4 sm:p-6 flex-1 flex flex-col gap-4 overflow-y-auto max-h-[500px]">
                {upcomingEvents.length > 0 ? (
                  upcomingEvents.map((ev) => (
                    <div key={ev.id} className="flex items-center gap-4 bg-slate-50 border border-slate-100 p-3 rounded-lg">
                      <div className={`p-2 rounded-full ${ev.type === "birthday" ? "bg-pink-100 text-pink-600" : "bg-orange-100 text-orange-600"}`}>
                        {ev.type === "birthday" ? <CalendarDays className="h-5 w-5" /> : <Car className="h-5 w-5" />}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-slate-800 text-sm truncate">{ev.title}</p>
                        <p className="text-xs text-slate-500">{ev.date.toLocaleDateString("tr-TR")} • {ev.days === 0 ? "Bugün" : `${ev.days} gün kaldı`}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                    <Bell className="h-8 w-8 text-slate-300 mb-2 opacity-50" />
                    <p className="text-sm">Yaklaşan 30 gün içinde önemli veri bulunmuyor.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-4 space-y-4">
            <div className="flex justify-between items-center bg-transparent py-2">
              <h3 className="font-bold text-lg flex items-center text-slate-800">
                <AlertCircle className="w-5 h-5 mr-2 text-rose-500" />
                Gündem
              </h3>
            </div>

            <div className="space-y-3">
              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
                  ))}
                </div>
              ) : tasks.length > 0 ? (
                tasks.map((task: any) => (
                  <div key={task.id} className="flex p-4 border rounded-md bg-card hover:bg-muted/50 transition-colors justify-between items-center group">
                    <div className="flex items-start gap-4">
                      <div className={`mt-1 p-2 rounded-full ${
                        task.type === "Yenileme" ? "bg-amber-100 text-amber-600" :
                        task.type === "Tahsilat" ? "bg-rose-100 text-rose-600" :
                        task.type === "Toplantı" ? "bg-stone-100 text-stone-700" :
                        "bg-emerald-100 text-emerald-600"
                      }`}>
                        {task.type === "Toplantı" ? <CalendarDays className="w-5 h-5 p-0.5" /> :
                          task.type === "Yenileme" ? <AlertCircle className="w-5 h-5 p-0.5" /> :
                          task.type === "Tahsilat" ? <AlertCircle className="w-5 h-5 p-0.5" /> :
                          <CheckCircle2 className="w-5 h-5 p-0.5" />}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-800">{task.title}</span>
                        <span className="text-sm text-muted-foreground">{task.time}</span>
                        {task.notes && <span className="text-xs text-slate-500 mt-1 max-w-md truncate">{task.notes}</span>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        task.urgency === "Kritik" ? "text-rose-700 bg-rose-100" :
                        task.urgency === "Yüksek" ? "text-amber-700 bg-amber-100" :
                        "text-slate-600 bg-slate-100"
                      }`}>
                        {task.urgency}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs cursor-pointer text-slate-600 hover:text-slate-900"
                          onClick={() => { setEditTask(task); setEditOpen(true); }}
                        >
                          <Pencil className="w-3 h-3 mr-1" /> Düzenle
                        </Button>
                        {task.status !== "Tamamlandı" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs cursor-pointer text-slate-600 hover:text-slate-900"
                            onClick={() => {
                              // Görevde numara geçiyorsa onu, yoksa başlıkta adı geçen müşterinin numarasını ara.
                              const text = `${task.title || ""} ${task.notes || ""}`;
                              const inText = text.match(/(?:\+?90|0)?\s*5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/)?.[0];
                              const lower = text.toLocaleLowerCase("tr-TR");
                              const customer = customers.find((c) => c.name && c.phone && lower.includes(String(c.name).toLocaleLowerCase("tr-TR")));
                              const digits = String(inText || customer?.phone || "").replace(/\D/g, "");
                              if (digits.length >= 10) {
                                window.location.href = `tel:${digits.length === 10 ? "0" + digits : digits}`;
                              } else {
                                toast.info("Aranacak numara bulunamadı", { description: "Görev başlığına müşteri adını ya da notlara telefon numarasını ekleyin." });
                              }
                            }}
                          >
                            <PhoneCall className="w-3 h-3 mr-1" /> Ara
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 cursor-pointer text-rose-500 hover:bg-rose-100 hover:text-rose-700"
                          onClick={async () => {
                            if (window.confirm("Bu görevi silmek istediğinize emin misiniz?")) {
                              try {
                                await deleteDocument("tasks", task.id);
                                toast.success("Görev silindi.");
                              } catch (e: any) {
                                toast.error("Hata: " + e.message);
                              }
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-sm text-slate-500 bg-white rounded-md border">
                  Bekleyen görev bulunmuyor.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === "calendar" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2">
            <Card className="border-slate-200/60 shadow-sm">
              <div className="p-4 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
                  <div className="font-bold text-slate-800 min-w-[180px] text-center">{monthNamesTR[calMonth]} {calYear}</div>
                  <Button variant="outline" size="sm" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const d = new Date();
                    setCalMonth(d.getMonth());
                    setCalYear(d.getFullYear());
                    setSelectedDay(toDayKey(d));
                  }}
                >
                  Bugün
                </Button>
              </div>
              <CardContent className="p-4">
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((d) => (
                    <div key={d} className="text-xs font-bold text-slate-500 text-center py-1">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarGrid.map((cell, i) => {
                    if (!cell.day) return <div key={i} className="aspect-square" />;
                    const isToday = cell.key === todayKey;
                    const isSelected = cell.key === selectedDay;
                    const taskCount = cell.key ? (tasksByDay[cell.key]?.length || 0) : 0;
                    const noteCount = cell.key ? (notesByDay[cell.key]?.length || 0) : 0;
                    return (
                      <button
                        key={i}
                        onClick={() => setSelectedDay(cell.key)}
                        className={`aspect-square rounded-lg border text-xs p-1 flex flex-col items-start justify-between transition-all cursor-pointer ${
                          isSelected ? "border-stone-400 bg-stone-100" :
                          isToday ? "border-emerald-400 bg-emerald-50" :
                          "border-slate-100 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span className={`font-semibold ${isToday ? "text-emerald-700" : "text-slate-700"}`}>{cell.day}</span>
                        <div className="flex gap-0.5 flex-wrap">
                          {taskCount > 0 && <span className="text-[9px] bg-rose-100 text-rose-700 px-1 rounded">{taskCount} gr</span>}
                          {noteCount > 0 && <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded">{noteCount} not</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-1">
            <Card className="border-slate-200/60 shadow-sm sticky top-4">
              <div className="p-4 border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-800">{selectedDay || "Bir gün seçin"}</h3>
                    <p className="text-xs text-slate-500">{selectedDay ? `${selectedDayTasks.length} görev · ${selectedDayNotes.length} not` : "Sol taraftan bir gün seçin"}</p>
                  </div>
                </div>
                {selectedDay && (
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => setAddQuickOpen(true)}>
                      <Plus className="h-3 w-3 mr-1" /> Görev
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openNoteDialog(selectedDay)}>
                      <StickyNote className="h-3 w-3 mr-1" /> Not
                    </Button>
                  </div>
                )}
              </div>
              <CardContent className="p-4 space-y-3 max-h-[500px] overflow-y-auto">
                {selectedDay ? (
                  <>
                    {selectedDayTasks.length === 0 && selectedDayNotes.length === 0 && (
                      <div className="text-center py-6 text-xs text-slate-400">Bu gün için görev veya not yok.</div>
                    )}
                    {selectedDayTasks.map((t) => (
                      <div key={t.id} className="p-3 border border-slate-100 rounded-lg bg-rose-50/40">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="text-xs text-rose-600 font-bold">{t.type}</div>
                            <div className="text-sm font-semibold text-slate-800">{t.title}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{t.time}</div>
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => { setEditTask(t); setEditOpen(true); }}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-rose-500"
                              onClick={async () => {
                                if (window.confirm("Görevi silmek istiyor musunuz?")) {
                                  await deleteDocument("tasks", t.id);
                                  toast.success("Görev silindi.");
                                }
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {selectedDayNotes.map((n) => (
                      <div key={n.id} className="p-3 border border-amber-100 rounded-lg bg-amber-50/40">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            {n.title && <div className="text-sm font-semibold text-slate-800">{n.title}</div>}
                            <div className="text-xs text-slate-600 whitespace-pre-wrap mt-1">{n.content}</div>
                          </div>
                          <div className="flex gap-1 ml-2">
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => openNoteDialog(selectedDay, n)}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-rose-500"
                              onClick={async () => {
                                if (window.confirm("Notu silmek istiyor musunuz?")) {
                                  await deleteCalendarNote(n.id);
                                  toast.success("Not silindi.");
                                }
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="text-center py-10 text-xs text-slate-400">
                    <CalendarDays className="h-8 w-8 mx-auto text-slate-200 mb-2" />
                    Takvimden bir gün seçin
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {editOpen && (
        <AddTaskDialog
          editTask={editTask}
          open={editOpen}
          onOpenChange={(o) => {
            setEditOpen(o);
            if (!o) setEditTask(null);
          }}
          hideTrigger
        />
      )}

      {addQuickOpen && selectedDay && (
        <AddTaskDialog
          open={addQuickOpen}
          onOpenChange={setAddQuickOpen}
          defaultDate={selectedDay}
          hideTrigger
        />
      )}

      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>{noteEditId ? "Notu Düzenle" : "Günlük Not"} — {selectedDay}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Input placeholder="Başlık (opsiyonel)" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
            <Textarea placeholder="Not içeriği..." value={noteContent} onChange={(e) => setNoteContent(e.target.value)} rows={5} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteDialogOpen(false)}>İptal</Button>
            <Button onClick={saveNote} className="bg-stone-900 hover:bg-stone-800">{noteEditId ? "Güncelle" : "Kaydet"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
