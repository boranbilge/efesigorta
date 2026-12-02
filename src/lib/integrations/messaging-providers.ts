import "server-only";

import { randomUUID } from "node:crypto";
import { BRAND } from "@/config/brand";

export type MessagingProviderId = "whatsapp" | "telegram" | "email" | "meta_ads";

export type MessagingProviderStatus = {
  id: MessagingProviderId;
  name: string;
  configured: boolean;
};

function configured(...values: Array<string | undefined>) {
  return values.every((value) => Boolean(value?.trim()));
}

export function messagingProviderStatuses(): MessagingProviderStatus[] {
  return [
    {
      id: "whatsapp",
      name: "WhatsApp",
      configured: configured(
        process.env.WHATSAPP_ACCESS_TOKEN,
        process.env.WHATSAPP_PHONE_NUMBER_ID,
        process.env.WHATSAPP_TEST_TO,
      ),
    },
    {
      id: "telegram",
      name: "Telegram",
      configured: configured(process.env.TELEGRAM_BOT_TOKEN, process.env.TELEGRAM_CHAT_ID),
    },
    {
      id: "email",
      name: "E-posta",
      configured: configured(
        process.env.RESEND_API_KEY,
        process.env.MAIL_FROM,
        process.env.INTEGRATION_TEST_EMAIL,
      ),
    },
    {
      id: "meta_ads",
      name: "Meta Reklamlar",
      configured: configured(process.env.META_ACCESS_TOKEN, process.env.META_AD_ACCOUNT_ID),
    },
  ];
}

async function providerFetch(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        data?.error?.message || data?.description || data?.message || `${response.status} ${response.statusText}`;
      throw new Error(String(message));
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function testWhatsApp() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN!;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const recipient = process.env.WHATSAPP_TEST_TO!;
  const version = process.env.WHATSAPP_GRAPH_VERSION || "v25.0";
  const template = process.env.WHATSAPP_TEST_TEMPLATE || "hello_world";
  const language = process.env.WHATSAPP_TEST_TEMPLATE_LANGUAGE || "en_US";

  return providerFetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient,
      type: "template",
      template: { name: template, language: { code: language } },
    }),
  });
}

async function testTelegram() {
  const token = process.env.TELEGRAM_BOT_TOKEN!;
  return providerFetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: process.env.TELEGRAM_CHAT_ID,
      text: `${BRAND.name} Telegram entegrasyonu başarıyla çalışıyor.`,
      disable_notification: false,
    }),
  });
}

/** Resend ile e-posta gönderimi için gerekli ayarlar tanımlı mı? */
export function emailConfigured() {
  return configured(process.env.RESEND_API_KEY, process.env.MAIL_FROM);
}

/** Resend üzerinden düz metin e-posta gönderir. */
export async function sendEmail(input: { to: string[]; subject: string; text: string; replyTo?: string }) {
  if (!emailConfigured()) throw new Error("E-posta ayarları eksik (RESEND_API_KEY / MAIL_FROM).");
  return providerFetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `${BRAND.slug}-${randomUUID()}`,
      "User-Agent": `${BRAND.slug}/1.0`,
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
    }),
  });
}

async function testEmail() {
  return providerFetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `${BRAND.slug}-test-${randomUUID()}`,
      "User-Agent": `${BRAND.slug}/1.0`,
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [process.env.INTEGRATION_TEST_EMAIL],
      subject: `${BRAND.name} entegrasyon testi`,
      text: `${BRAND.name} e-posta entegrasyonu başarıyla çalışıyor.`,
    }),
  });
}

async function testMetaAds() {
  const version = process.env.META_GRAPH_VERSION || "v25.0";
  const accountId = process.env.META_AD_ACCOUNT_ID!.replace(/^act_/, "");
  return providerFetch(`https://graph.facebook.com/${version}/act_${accountId}?fields=id,name,account_status`, {
    headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` },
  });
}

export async function testMessagingProvider(provider: MessagingProviderId) {
  const status = messagingProviderStatuses().find((item) => item.id === provider);
  if (!status) throw new Error("Bilinmeyen entegrasyon.");
  if (!status.configured) throw new Error(`${status.name} ortam değişkenleri eksik.`);

  if (provider === "whatsapp") return testWhatsApp();
  if (provider === "telegram") return testTelegram();
  if (provider === "meta_ads") return testMetaAds();
  return testEmail();
}
