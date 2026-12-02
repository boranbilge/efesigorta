import { BRAND } from "@/config/brand";

/**
 * Panel'in tek kullanıcılı (tek acente) kimliği.
 *
 * Panel girişi Firebase Auth değil, sunucu tarafı şifre kapısıdır (panel-login).
 * Giriş başarılı olunca sunucu bu sabit UID için bir Firebase custom token üretir;
 * client onunla Firebase'e giriş yapar ve Firestore kuralları yalnızca bu UID'e
 * `tenants/{PANEL_TENANT_ID}` altında okuma/yazma izni verir.
 *
 * Hem sunucu route'ları hem client (auth-context) buradan okur; iki yerde ayrı
 * string tutup kaymasın diye tek kaynak.
 */

export const PANEL_FIREBASE_UID = `${BRAND.slug}-panel`;
export const PANEL_TENANT_ID = BRAND.tenantId;
export const PANEL_ROLE = "owner";
