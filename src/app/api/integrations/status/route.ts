import { NextResponse } from "next/server";
import { messagingProviderStatuses } from "@/lib/integrations/messaging-providers";
import { panelSessionFromRequest } from "@/lib/panel-session";

export async function GET(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });
  }
  return NextResponse.json({ providers: messagingProviderStatuses() });
}
