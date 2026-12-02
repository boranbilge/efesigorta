"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MessageCircle,
  Mail,
  Phone,
  CheckCircle2,
  User,
  MessageSquare,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { LandingNav } from "@/components/landing/landing-nav";
import { LandingFooter } from "@/components/landing/landing-footer";
import { BRAND } from "@/config/brand";

const WA_NUMBER = BRAND.phoneDigits;

type FormState = {
  name: string;
  phone: string;
  product: string;
  schedule: string;
  message: string;
};

const INITIAL: FormState = {
  name: "",
  phone: "",
  product: "trafik",
  schedule: "bu_hafta",
  message: "",
};

const PRODUCT_LABELS: Record<string, string> = {
  trafik: "Trafik Sigortası",
  kasko: "Kasko",
  konut_dask: "Konut & DASK",
  saglik: "Tamamlayıcı Sağlık",
  hayat_bes: "Hayat & BES",
  isyeri: "İşyeri / KOBİ",
  diger: "Diğer",
};

export function GorusmeTalepClient() {
  const [form, setForm] = useState<FormState>(INITIAL);
  const [submitted, setSubmitted] = useState<false | "sent" | "external">(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [website, setWebsite] = useState(""); // bot tuzağı

  const onChange =
    (key: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setForm((s) => ({ ...s, [key]: e.target.value }));
    };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2 || form.phone.replace(/\D/g, "").length < 10) {
      setError("Lütfen ad soyad ve geçerli bir telefon numarası girin.");
      return;
    }

    // 1) Önce doğrudan e-posta ile ilet (Resend)
    setSending(true);
    try {
      const res = await fetch("/api/talep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, website }),
      });
      if (res.ok) {
        setSubmitted("sent");
        setSending(false);
        return;
      }
      if (res.status === 400 || res.status === 429) {
        const data = await res.json().catch(() => null);
        setError(data?.error || "Talep gönderilemedi.");
        setSending(false);
        return;
      }
    } catch {
      // ağ hatası → aşağıdaki yedek yönteme düş
    }
    setSending(false);

    // 2) Yedek: WhatsApp veya e-posta uygulaması
    const productLabel = PRODUCT_LABELS[form.product] || form.product;
    const scheduleLabel =
      {
        bu_hafta: "Bu hafta içinde",
        gelecek_hafta: "Önümüzdeki hafta",
        bu_ay: "Bu ay içinde",
        esnek: "Esnek",
      }[form.schedule] || form.schedule;

    const text = [
      `Merhaba, ${BRAND.agencyName}'dan teklif ve görüşme talep ediyorum:`,
      "",
      `• Ad Soyad: ${form.name}`,
      `• Telefon: ${form.phone}`,
      `• İlgilendiğim ürün: ${productLabel}`,
      `• Görüşme tercihi: ${scheduleLabel}`,
      ...(form.message ? ["", `Not: ${form.message}`] : []),
    ].join("\n");

    const url = WA_NUMBER
      ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`
      : `mailto:${BRAND.notifyEmail}?subject=${encodeURIComponent("Teklif / görüşme talebi")}&body=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setSubmitted("external");
  };

  return (
    <main className="bg-white text-slate-900 antialiased">
      <LandingNav />

      <section className="relative bg-gradient-to-b from-slate-50 via-white to-white border-b border-slate-100">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 h-[500px] w-[min(800px,100%)] rounded-full bg-amber-100/40 blur-[120px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-5 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ana sayfaya dön
          </Link>

          <div className="mt-8 grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-start">
            {/* Sol — başlık ve bilgi */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#161412]/5 ring-1 ring-[#161412]/15 px-3 py-1 text-xs font-semibold text-[#161412]">
                <Calendar className="h-3.5 w-3.5" />
                Görüşme & Teklif Talebi
              </div>
              <h1 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
                Size en uygun poliçeyi
                <span className="block text-[#161412]">birlikte belirleyelim.</span>
              </h1>
              <p className="mt-4 text-base lg:text-lg text-slate-600 leading-relaxed">
                Aşağıdaki formu doldurun, ekibimiz <strong className="text-slate-900">aynı gün</strong>{" "}
                size dönüş yapıp ihtiyacınıza en uygun teklifi hazırlasın.
              </p>

              <div className="mt-8 space-y-3">
                {[
                  { i: CheckCircle2, t: "Aynı gün dönüş garantisi (mesai saatleri içinde)" },
                  { i: CheckCircle2, t: "Anlaşmalı şirketlerden karşılaştırmalı teklif" },
                  { i: CheckCircle2, t: "Hasar anında yanınızdayız — süreç takibi bizde" },
                  { i: CheckCircle2, t: "Yenileme tarihinizde hatırlatma ve yeni teklif" },
                ].map(({ i: Icon, t }) => (
                  <div key={t} className="flex items-start gap-2.5">
                    <Icon className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-700">{t}</span>
                  </div>
                ))}
              </div>

              <div className="mt-10 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Doğrudan iletişim
                </div>
                <div className="space-y-2.5">
                  {WA_NUMBER && (<>
                  <a
                    href={`https://wa.me/${WA_NUMBER}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp: {BRAND.phoneDisplay}
                  </a>
                  <a
                    href={BRAND.phoneHref}
                    className="flex items-center gap-2.5 text-sm font-medium text-slate-700 hover:text-slate-900"
                  >
                    <Phone className="h-4 w-4 text-slate-500" />
                    Telefon: {BRAND.phoneDisplay}
                  </a>
                  </>)}
                  <a
                    href={`mailto:${BRAND.email}`}
                    className="flex items-center gap-2.5 text-sm font-medium text-slate-700 hover:text-slate-900"
                  >
                    <Mail className="h-4 w-4 text-slate-500" />
                    {BRAND.email}
                  </a>
                </div>
              </div>
            </div>

            {/* Sağ — form */}
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-br from-amber-100/40 via-amber-100/30 to-transparent rounded-3xl blur-2xl pointer-events-none" />
              <div className="relative rounded-3xl bg-white border border-slate-200 p-6 lg:p-8 shadow-xl shadow-slate-200/60">
                {submitted ? (
                  <SuccessState mode={submitted} onReset={() => setSubmitted(false)} />
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Ad Soyad" icon={User} required>
                        <input
                          required
                          value={form.name}
                          onChange={onChange("name")}
                          placeholder="Adınız Soyadınız"
                          className="form-input"
                        />
                      </Field>
                      <Field label="Telefon" icon={Phone} required>
                        <input
                          required
                          type="tel"
                          value={form.phone}
                          onChange={onChange("phone")}
                          placeholder="0532 000 00 00"
                          className="form-input"
                        />
                      </Field>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="İlgilendiğiniz Ürün" icon={ShieldCheck}>
                        <select
                          value={form.product}
                          onChange={onChange("product")}
                          className="form-input"
                        >
                          {Object.entries(PRODUCT_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Görüşme Tercihi" icon={Calendar}>
                        <select
                          value={form.schedule}
                          onChange={onChange("schedule")}
                          className="form-input"
                        >
                          <option value="bu_hafta">Bu hafta içinde</option>
                          <option value="gelecek_hafta">Önümüzdeki hafta</option>
                          <option value="bu_ay">Bu ay içinde</option>
                          <option value="esnek">Esnek</option>
                        </select>
                      </Field>
                    </div>

                    <Field label="Eklemek istediğiniz not (opsiyonel)" icon={MessageSquare}>
                      <textarea
                        value={form.message}
                        onChange={onChange("message")}
                        rows={3}
                        placeholder="Araç plakası, mevcut poliçeniz, özel bir talebiniz..."
                        className="form-input resize-none"
                      />
                    </Field>

                    {/* Bot tuzağı — ekranda görünmez */}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="absolute -left-[9999px] h-0 w-0 opacity-0"
                    />

                    {error && (
                      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sending}
                      className="w-full h-12 rounded-xl bg-[#161412] hover:bg-[#2e2a24] text-white text-sm font-semibold transition-all shadow-lg flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-wait"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {sending ? "Gönderiliyor..." : "Talebi gönder"}
                    </button>

                    <p className="text-xs text-slate-500 text-center leading-relaxed">
                      Form gönderildiğinde bilgileriniz {BRAND.agencyName} ekibine iletilir. Gönderdiğiniz
                      bilgiler {" "}
                      <Link href="/yasal/kvkk" className="text-[#161412] underline-offset-2 hover:underline">
                        KVKK Aydınlatma Metni
                      </Link>{" "}
                      kapsamında işlenir.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <LandingFooter />

      <style>{`
        .form-input {
          width: 100%;
          height: 2.75rem;
          padding: 0 0.875rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 0.75rem;
          font-size: 0.9rem;
          color: #0f172a;
          font-weight: 500;
          outline: none;
          transition: all 0.15s;
        }
        textarea.form-input {
          height: auto;
          padding: 0.75rem 0.875rem;
          line-height: 1.5;
        }
        .form-input:focus {
          border-color: #161412;
          background: white;
          box-shadow: 0 0 0 4px rgba(3, 51, 161, 0.1);
        }
        .form-input::placeholder {
          color: #94a3b8;
          font-weight: 400;
        }
        select.form-input {
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 1rem center;
          padding-right: 2.5rem;
        }
      `}</style>
    </main>
  );
}

function Field({
  label,
  icon: Icon,
  required,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon className="h-3.5 w-3.5 text-slate-400" />
        <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
          {label}
          {required && <span className="text-rose-500 ml-1">*</span>}
        </span>
      </div>
      {children}
    </label>
  );
}

function SuccessState({ mode, onReset }: { mode: "sent" | "external"; onReset: () => void }) {
  return (
    <div className="text-center py-8">
      <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-50 ring-1 ring-emerald-100 flex items-center justify-center mb-5">
        <CheckCircle2 className="h-8 w-8 text-emerald-600" strokeWidth={2.2} />
      </div>
      {mode === "sent" ? (
        <>
          <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Talebiniz alındı</h3>
          <p className="mt-3 text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            Teşekkür ederiz. Ekibimiz en kısa sürede, mesai saatleri içinde <strong className="text-slate-900">aynı gün</strong> size dönüş yapacak.
          </p>
        </>
      ) : (
        <>
          <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{WA_NUMBER ? "WhatsApp" : "E-posta uygulaması"} açıldı</h3>
          <p className="mt-3 text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            Mesajınızı göndermek için yeni açılan {WA_NUMBER ? "WhatsApp sekmesinde" : "e-posta penceresinde"}{" "}
            <strong className="text-slate-900">Gönder</strong> tuşuna basın. Aynı gün size dönüş yapacağız.
          </p>
        </>
      )}
      <div className="mt-7 flex flex-col sm:flex-row justify-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#161412] hover:bg-[#2e2a24] text-white text-sm font-semibold"
        >
          Ana sayfaya dön
        </Link>
        <button
          onClick={onReset}
          className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold"
        >
          Yeni form gönder
        </button>
      </div>
    </div>
  );
}
