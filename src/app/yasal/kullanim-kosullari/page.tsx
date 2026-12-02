import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal/legal-layout";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Kullanım Koşulları",
  description:
    `${BRAND.name} Kullanım Koşulları — hizmetin kapsamı, üyelik, ücretlendirme, sorumluluklar ve fesih şartları.`,
};

export default function KullanimKosullariPage() {
  return (
    <LegalLayout
      title="Kullanım Koşulları"
      subtitle={`${BRAND.name} hizmetini kullanırken uymanız gereken kurallar ve hizmetimiz kapsamında geçerli olan koşullar.`}
      updatedAt="9 Haziran 2026"
      current="/yasal/kullanim-kosullari"
    >
      <h2>1. Taraflar</h2>
      <p>
        Bu sözleşme; {BRAND.name} hizmetini sunan <strong>{BRAND.name}</strong> ("Hizmet Sağlayıcı") ile
        hizmete üye olan gerçek veya tüzel kişi <strong>Kullanıcı</strong> ("Acente") arasında
        elektronik ortamda akdedilir.
      </p>

      <h2>2. Hizmetin Konusu</h2>
      <p>
        {BRAND.name}; sigorta acenteleri için müşteri yönetimi, poliçe takibi, hasar süreci, tahsilat,
        hayat & BES, filo yönetimi, komisyon mutabakatı ve raporlama modüllerini içeren bulut tabanlı
        bir SaaS hizmetidir. Hizmet, web tarayıcısı ve mobil cihazlar üzerinden sunulur.
      </p>

      <h2>3. Üyelik</h2>
      <ul>
        <li>Üyelik 18 yaş üstü, fiil ehliyetine sahip gerçek/tüzel kişiler tarafından yapılabilir.</li>
        <li>Kayıt sırasında verilen bilgilerin doğruluğu Kullanıcı sorumluluğundadır.</li>
        <li>Kullanıcı, hesap güvenliğinden (şifre, oturum) bizzat sorumludur.</li>
      </ul>

      <h2>4. Ücretsiz Deneme</h2>
      <p>
        Yeni kayıt olan Kullanıcılara <strong>14 gün ücretsiz deneme</strong> sunulur. Bu süreçte
        kredi kartı bilgisi alınmaz, deneme sonunda otomatik ücretlendirme yapılmaz. Deneme bittiğinde
        hesap pasife düşer; aktif kullanım için ücretli bir paket seçimi gerekir.
      </p>

      <h2>5. Paketler ve Ücretlendirme</h2>
      <h3>5.1. Standart Paket</h3>
      <ul>
        <li>Yıllık 3.990 ₺ (KDV dahil) peşin ödeme</li>
        <li>Sınırsız kullanıcı, sınırsız müşteri ve poliçe</li>
        <li>Tüm modüllere tam erişim, e-posta destek</li>
        <li>İkinci yılda otomatik %20 sadakat indirimi</li>
      </ul>

      <h3>5.2. Kurumsal Paket</h3>
      <ul>
        <li>Yıllık 9.990 ₺ (KDV dahil) + tek seferlik 1.990 ₺ kurulum bedeli</li>
        <li>Kullanıcının kendi Google Cloud hesabında barındırma</li>
        <li>Özel onboarding, öncelikli WhatsApp destek, SLA garantisi</li>
      </ul>

      <h3>5.3. Ödeme Yöntemi</h3>
      <p>
        Şu an için ödeme yalnızca <strong>banka havalesi / EFT</strong> ile alınmaktadır. Ödeme sonrası
        e-Arşiv faturası kayıtlı e-posta adresinize gönderilir. Online ödeme altyapısı yakın dönemde
        eklenecektir.
      </p>

      <div className="callout">
        <strong>Önemli:</strong> Tüm fiyatlar KDV dahildir. Yıl içerisinde fiyat artışı yapılsa dahi,
        mevcut Kullanıcının sözleşme döneminde fiyatı sabit kalır.
      </div>

      <h2>6. Kullanıcının Yükümlülükleri</h2>
      <ul>
        <li>Hizmeti yürürlükteki yasalara, ahlak kurallarına ve sözleşmeye uygun kullanmak</li>
        <li>Üçüncü kişilerin haklarını ihlal edecek içerikler eklememek</li>
        <li>Yetkili olmadığı verileri sisteme yüklememek</li>
        <li>KVKK kapsamında son müşteri rızalarını almaktan kendisi sorumlu olmak</li>
      </ul>

      <h2>7. Hizmet Sağlayıcının Yükümlülükleri</h2>
      <ul>
        <li>Hizmetin teknik olarak çalışır halde tutulması (%99 uptime hedefi)</li>
        <li>Verilerin güvenliği ve KVKK uyumu için gerekli teknik tedbirleri alma</li>
        <li>Sözleşme süresince destek hizmeti sağlama</li>
        <li>Veri ihracatını ve silinmesini her zaman mümkün kılma</li>
      </ul>

      <h2>8. Sorumluluk Sınırı</h2>
      <p>
        {BRAND.name}; mücbir sebepler, internet servis sağlayıcı kaynaklı kesintiler, Kullanıcı'nın
        kendi hatasından kaynaklı veri kayıpları ile üçüncü taraf entegrasyonlardan doğan
        problemlerden sorumlu tutulamaz. Toplam sorumluluk, Kullanıcı'nın son 12 ayda ödediği ücretle
        sınırlıdır.
      </p>

      <h2>9. Fesih</h2>
      <ul>
        <li>Kullanıcı, sözleşmeyi istediği zaman tek taraflı feshedebilir; iade işlemleri 14 günlük cayma hakkı çerçevesinde değerlendirilir.</li>
        <li>Hizmet Sağlayıcı, sözleşme şartlarına aykırı kullanım halinde önceden bildirimle hesabı askıya alabilir.</li>
        <li>Fesih halinde Kullanıcı verisi 24 saatte teslim edilir, 30 gün sonra otomatik silinir.</li>
      </ul>

      <h2>10. Uyuşmazlık ve Yetkili Mahkeme</h2>
      <p>
        İşbu sözleşmeden doğan uyuşmazlıklarda Türk Hukuku uygulanır. İstanbul Anadolu Mahkemeleri ve
        İcra Daireleri yetkilidir. Tüketici uyuşmazlıkları için ilgili Tüketici Hakem Heyetleri
        yetkilidir.
      </p>

      <h2>11. İletişim</h2>
      <p>
        Sözleşme ile ilgili sorularınız için:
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
