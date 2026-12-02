import { NextResponse } from "next/server";
import {
  testMessagingProvider,
  type MessagingProviderId,
} from "@/lib/integrations/messaging-providers";
import { panelSessionFromRequest } from "@/lib/panel-session";

const providerIds = new Set<MessagingProviderId>(["whatsapp", "telegram", "email", "meta_ads"]);

export async function POST(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const provider = String(body?.provider || "") as MessagingProviderId;
  if (!providerIds.has(provider)) {
    return NextResponse.json({ error: "Geçersiz entegrasyon." }, { status: 400 });
  }

  try {
    await testMessagingProvider(provider);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Entegrasyon testi başarısız.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
