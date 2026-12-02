import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal/legal-layout";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Çerez Politikası",
  description:
    `${BRAND.name} web sitesi ve uygulamasında kullanılan çerezler, amaçları ve yönetim seçenekleri.`,
};

export default function CerezPage() {
  return (
    <LegalLayout
      title="Çerez Politikası"
      subtitle="Web sitemizde ve uygulamamızda kullandığımız çerezler ve bu çerezleri nasıl yönetebileceğiniz hakkında bilgi."
      updatedAt="9 Haziran 2026"
      current="/yasal/cerez"
    >
      <h2>1. Çerez Nedir?</h2>
      <p>
        Çerezler (cookies), bir web sitesini ziyaret ettiğinizde tarayıcınız tarafından küçük metin
        dosyaları olarak cihazınıza kaydedilen verilerdir. Çerezler; web sitesinin sizi tanımasına,
        tercihlerinizi hatırlamasına ve genel kullanım deneyiminizi iyileştirmesine olanak sağlar.
      </p>

      <h2>2. Kullandığımız Çerez Türleri</h2>

      <h3>2.1. Zorunlu (Strictly Necessary) Çerezler</h3>
      <p>
        Sitenin çalışması için zorunludur. Oturum açma, güvenlik, kullanıcı kimliği gibi temel
        işlevler bu çerezlerle sağlanır. <strong>Devre dışı bırakılamaz.</strong>
      </p>
      <ul>
        <li><code>{BRAND.slug}_panel_session</code> — Oturum kimliği, oturum sonunda silinir</li>
        <li><code>theme</code> — Açık/koyu tema tercihi, yerel olarak tarayıcıda saklanır</li>
      </ul>

      <h3>2.2. Performans / Analitik Çerezler</h3>
      <p>
        Ziyaretçi sayısı, en çok kullanılan sayfalar, hata raporları gibi anonim istatistikleri
        toplamak için kullanılır. <strong>Tarayıcınızdan kapatabilirsiniz.</strong>
      </p>
      <ul>
        <li>Google Analytics (anonim, IP maskelenmiş) — kullanım istatistikleri</li>
      </ul>

      <h3>2.3. İşlevsellik Çerezleri</h3>
      <p>
        Tercih ettiğiniz dil, görünüm modu (açık / koyu tema), filtre seçenekleri gibi tercihleri
        hatırlamak için kullanılır.
      </p>

      <h3>2.4. Pazarlama Çerezleri</h3>
      <p>
        Şu an için pazarlama amaçlı üçüncü taraf çerez <strong>kullanılmamaktadır</strong>.
        İleride eklenecek olursa, ayrıca açık rızanız alınacaktır.
      </p>

      <h2>3. Üçüncü Taraf Çerezler</h2>
      <p>
        Bazı sayfalarımızda gömülü video, harita veya WhatsApp ile iletişim butonu gibi üçüncü taraf
        hizmetler kullanılabilir. Bu hizmetler kendi çerezlerini bırakabilir ve bu çerezler kendi
        gizlilik politikalarına tabidir.
      </p>

      <div className="callout">
        <strong>İpucu:</strong> Üçüncü taraf hizmetlerin çerez politikalarını incelemek için ilgili
        sağlayıcının (Google, Meta, vb.) gizlilik sayfalarını ziyaret edebilirsiniz.
      </div>

      <h2>4. Çerez Yönetimi</h2>
      <p>
        Tarayıcınızın ayarlarından mevcut çerezleri silebilir, gelecekteki çerezleri engelleyebilir
        veya çerez ayarlarınızı yönetebilirsiniz. Aşağıdaki bağlantılardan tarayıcınıza özel rehbere
        ulaşabilirsiniz:
      </p>
      <ul>
        <li>
          <a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer">
            Google Chrome
          </a>
        </li>
        <li>
          <a href="https://support.mozilla.org/tr/kb/cerezler" target="_blank" rel="noopener noreferrer">
            Mozilla Firefox
          </a>
        </li>
        <li>
          <a href="https://support.apple.com/tr-tr/guide/safari/sfri11471" target="_blank" rel="noopener noreferrer">
            Apple Safari
          </a>
        </li>
        <li>
          <a href="https://support.microsoft.com/tr-tr/windows" target="_blank" rel="noopener noreferrer">
            Microsoft Edge
          </a>
        </li>
      </ul>

      <h2>5. Politika Değişiklikleri</h2>
      <p>
        Çerez Politikamız zaman zaman güncellenebilir. Güncel sürüm her zaman bu sayfada
        yayınlanacaktır. Önemli değişikliklerde kayıtlı e-posta adresinize bildirim göndereceğiz.
      </p>

      <h2>6. İletişim</h2>
      <p>
        Çerez politikamız hakkında sorularınız için:
        <br />
        <strong>E-posta:</strong> <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
        {BRAND.phoneHref && (<>
        <br />
        <strong>Telefon:</strong> <a href={BRAND.phoneHref}>{BRAND.phoneDisplay}</a>
        </>)}
      </p>
    </LegalLayout>
  );
}
