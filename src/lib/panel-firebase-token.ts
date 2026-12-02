import "server-only";

import { adminAuth } from "@/lib/firebase/admin";
import { PANEL_FIREBASE_UID, PANEL_ROLE, PANEL_TENANT_ID } from "@/lib/panel-identity";

/**
 * Panel oturumu için Firebase custom token üretir.
 *
 * Firebase Admin credential (FIREBASE_ADMIN_CREDENTIALS) tanımlı değilse ya da
 * herhangi bir hata olursa `null` döner — çağıran taraf bunu demo/localStorage
 * moduna zarif düşüş olarak yorumlar, girişi bozmaz.
 */
export async function mintPanelFirebaseToken(): Promise<string | null> {
  if (!process.env.FIREBASE_ADMIN_CREDENTIALS && process.env.NODE_ENV === "production") {
    // Prod'da explicit credential yoksa custom token üretilemez; demo moduna düş.
    return null;
  }
  try {
    return await adminAuth().createCustomToken(PANEL_FIREBASE_UID, {
      tenantId: PANEL_TENANT_ID,
      role: PANEL_ROLE,
      panel: true,
    });
  } catch (error) {
    console.warn("[panel-firebase-token] custom token üretilemedi, demo moduna düşülüyor:", error);
    return null;
  }
}
