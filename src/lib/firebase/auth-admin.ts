/**
 * Efe Sigorta DEMO modunda gerçek auth yok.
 * Yeni kullanıcı oluşturma sadece form akışını simüle eder.
 */
export const createSystemUserAuth = async (email: string, _pass: string) => {
  await new Promise(r => setTimeout(r, 300));
  return {
    uid: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    email,
  } as any;
};
