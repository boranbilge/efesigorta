"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, Send, Bot, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  listenCustomers, listenPolicies, listenClaims, listenProposals, listenSalesReps,
} from "@/lib/firebase/firestore";
import { askHadi, isAiEnabled, type HadiData, type ChatTurn } from "@/lib/ai/hadi";
import { BRAND } from "@/config/brand";

type Msg = { role: "user" | "assistant"; content: string; mode?: "ai" | "local" };

const SUGGESTIONS = [
  "Bu ayki üretimim nedir?",
  "Çapraz satış fırsatları",
  "Yaklaşan poliçe bitişleri",
  "Branş dağılımı",
];

const EMPTY: HadiData = { customers: [], policies: [], claims: [], proposals: [], reps: [] };

export function HadiAssistant() {
  const [open, setOpen] = useState(false);
  const [aiOn, setAiOn] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: `Merhaba! Ben **AICENTE**, ${BRAND.name} asistanınız. Portföyünüz hakkında soru sorabilirsiniz — bu ayki üretim, yaklaşan yenilemeler, temsilci performansı...` },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const dataRef = useRef<HadiData>(EMPTY);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Canlı veri aboneliği — bağlam her zaman güncel.
  useEffect(() => {
    const u1 = listenCustomers((d) => (dataRef.current = { ...dataRef.current, customers: d }));
    const u2 = listenPolicies((d) => (dataRef.current = { ...dataRef.current, policies: d }));
    const u3 = listenClaims((d) => (dataRef.current = { ...dataRef.current, claims: d }));
    const u4 = listenProposals((d) => (dataRef.current = { ...dataRef.current, proposals: d }));
    const u5 = listenSalesReps((d) => (dataRef.current = { ...dataRef.current, reps: d }));
    return () => { u1?.(); u2?.(); u3?.(); u4?.(); u5?.(); };
  }, []);

  useEffect(() => {
    if (open && aiOn === null) isAiEnabled().then(setAiOn).catch(() => setAiOn(false));
  }, [open, aiOn]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const history: ChatTurn[] = messages
      .filter((m) => m.role === "user" || m.content)
      .slice(-8)
      .map((m) => ({ role: m.role === "user" ? "user" : "model", text: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setInput("");
    setLoading(true);
    try {
      const { text: answer, usedAI } = await askHadi(q, dataRef.current, history);
      setMessages((prev) => [...prev, { role: "assistant", content: answer, mode: usedAI ? "ai" : "local" }]);
      if (usedAI && !aiOn) setAiOn(true);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "bilinmeyen hata";
      setMessages((prev) => [...prev, { role: "assistant", content: `Bir sorun oluştu: ${message}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Tetik butonu */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="AICENTE asistanı"
        className={cn(
          // Mobil: alt menünün üstünde; PC: sağ alt köşe
          "fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex h-12 w-12 items-center justify-center rounded-2xl transition-all md:bottom-6 md:right-6 md:h-14 md:w-14",
          "bg-gradient-to-br from-[#f5d27a] via-[#d4a017] to-[#8a6508] text-black shadow-lg shadow-amber-500/30 ring-1 ring-white/10 hover:scale-105 hover:shadow-xl hover:shadow-amber-500/40 hover:brightness-110",
        )}
      >
        <AnimatePresence mode="wait">
          {open ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
              <X className="h-5 w-5 md:h-6 md:w-6" />
            </motion.span>
          ) : (
            <motion.span key="s" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
              <Sparkles className="h-5 w-5 md:h-6 md:w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-x-3 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] z-50 flex h-[min(540px,calc(100dvh-12rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl md:inset-x-auto md:bottom-24 md:right-6 md:h-[min(560px,70vh)] md:w-full md:max-w-sm"
          >
            {/* Başlık */}
            <div className="flex items-center gap-3 border-b border-border bg-stone-950 px-4 py-3 text-white dark:bg-slate-900">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#f5d27a] to-[#d4a017] text-stone-950">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold leading-tight">
                  AICENTE
                  <span className={cn(
                    "rounded-full px-1.5 py-0.5 text-[9px] font-medium",
                    aiOn ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-white/60",
                  )}>
                    {aiOn === null ? "…" : aiOn ? "Gemini AI" : "yerel"}
                  </span>
                </div>
                <div className="text-[11px] text-white/60">{BRAND.name} asistanı</div>
              </div>
            </div>

            {/* Mesajlar */}
            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-stone-50/50 p-3 dark:bg-slate-950/40">
              {messages.map((m, i) => (
                <div key={i} className={cn("flex gap-2", m.role === "user" ? "justify-end" : "justify-start")}>
                  {m.role === "assistant" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-950 text-white dark:bg-amber-500 dark:text-stone-950">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div className={cn(
                    "max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm",
                    m.role === "user"
                      ? "rounded-br-sm bg-stone-950 text-white dark:bg-slate-800"
                      : "rounded-bl-sm border border-border bg-background text-foreground",
                  )}>
                    {renderMarkdown(m.content)}
                  </div>
                  {m.role === "user" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-200 text-stone-700 dark:bg-slate-700 dark:text-slate-200">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex gap-2">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-950 text-white dark:bg-amber-500 dark:text-stone-950">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-border bg-background px-3 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> düşünüyor…
                  </div>
                </div>
              )}

              {/* Öneriler (sadece ilk mesajdayken) */}
              {messages.length === 1 && !loading && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-stone-400 hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Girdi */}
            <div className="flex items-center gap-2 border-t border-border bg-background p-2.5">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send(input)}
                placeholder="Bir şey sorun..."
                disabled={loading}
                className="bg-slate-50"
              />
              <Button size="icon" onClick={() => send(input)} disabled={loading || !input.trim()} className="shrink-0">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Çok hafif markdown: **kalın** ve satır içi `kod` desteği. */
function renderMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) {
      return <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>;
    }
    return <span key={i}>{p}</span>;
  });
}
