import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal/legal-layout";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Gizlilik Politikası",
  description:
    `${BRAND.name} Gizlilik Politikası — kişisel verilerin işlenmesi, saklanması, paylaşılması ve haklarınız hakkında bilgi.`,
};

export default function GizlilikPage() {
  return (
    <LegalLayout
      title="Gizlilik Politikası"
      subtitle={`${BRAND.name} olarak gizliliğinize ve verilerinizin güvenliğine verdiğimiz önemi açıklamak için bu politikayı hazırladık.`}
      updatedAt="9 Haziran 2026"
      current="/yasal/gizlilik"
    >
      <h2>1. Amaç ve Kapsam</h2>
      <p>
        Bu Gizlilik Politikası; <strong>{BRAND.name}</strong> tarafından sunulan sigorta acente yönetim
        paneli hizmeti ({BRAND.domain}, panel.{BRAND.domain} ve uzantısı olan tüm alan adları) çerçevesinde
        elde edilen kişisel verilerin nasıl toplandığını, hangi amaçla işlendiğini, kimlerle
        paylaşıldığını ve kullanıcıların hakları konusunda bilgi vermek amacıyla hazırlanmıştır.
      </p>

      <h2>2. Veri Sorumlusu</h2>
      <p>
        Hizmet kapsamında veri sorumlusu, {BRAND.name}'yı işleten gerçek/tüzel kişi (bundan sonra
        "{BRAND.name}" olarak anılacaktır) sıfatıyla hareket eder. İletişim:{" "}
        <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>.
      </p>

      <h2>3. Hangi Veriler İşlenir?</h2>
      <h3>3.1. Hesap Bilgileri</h3>
      <ul>
        <li>Ad, soyad, e-posta adresi, telefon numarası</li>
        <li>Acente adı, vergi numarası, faaliyet adresi</li>
        <li>Kullanıcı oturum bilgileri, IP adresi, tarayıcı bilgisi</li>
      </ul>

      <h3>3.2. Operasyonel Veriler (Müşteri tarafından girilen)</h3>
      <ul>
        <li>Acentenin son müşterilerine ait ad, soyad, TC kimlik no, telefon, adres</li>
        <li>Poliçe içeriği, hasar dosyaları, tahsilat ve cari kayıtları</li>
        <li>Hayat / BES sözleşme bilgileri, filo / araç plaka bilgisi</li>
      </ul>

      <div className="callout">
        <strong>Not:</strong> Acente kullanıcısının panele girdiği son müşteri verileri bakımından
        {BRAND.name}, KVKK kapsamında "Veri İşleyen" sıfatıyla hareket eder. Veri sorumlusu, ilgili
        verileri sisteme giren acentedir.
      </div>

      <h2>4. Verilerin İşlenme Amaçları</h2>
      <ul>
        <li>Hizmetin sunulması, hesabınızın yönetilmesi ve teknik destek sağlanması</li>
        <li>Yasal yükümlülüklerin (faturalama, vergi mevzuatı, KVKK) yerine getirilmesi</li>
        <li>Hizmet kalitesinin geliştirilmesi, hata tespiti ve güvenlik denetimi</li>
        <li>Pazarlama iletişimleri (sadece açık rızanız bulunan durumlarda)</li>
      </ul>

      <h2>5. Verilerin Saklanma Yeri ve Süresi</h2>
      <p>
        Standart paket kullanıcıların verileri <strong>Google Cloud</strong> altyapısında
        izole şekilde saklanır. Kurumsal paket kullanıcıların verileri{" "}
        <strong>kendi Google Cloud hesaplarında</strong> bulunur; {BRAND.name} bu verilere yalnızca
        kullanıcının açık talebi üzerine, gerekli süre kadar erişim sağlar.
      </p>
      <p>
        Veriler, hesap aktif olduğu sürece saklanır. Hesabın kapatılması durumunda veriler{" "}
        <strong>24 saat içinde</strong> dışa aktarılarak teslim edilir, akabinde{" "}
        <strong>30 gün</strong> içinde güvenli şekilde silinir. Kullanıcı talep ederse aynı gün silme
        işlemi yapılır.
      </p>

      <h2>6. Verilerin Paylaşımı</h2>
      <p>
        {BRAND.name}, kullanıcı verilerini hiçbir koşulda üçüncü şahıslara <strong>satmaz</strong>.
        Veriler yalnızca aşağıdaki hallerde paylaşılır:
      </p>
      <ul>
        <li>Yasal yükümlülük gereği (mahkeme kararı, savcılık talebi vb.)</li>
        <li>Altyapı sağlayıcılar (Google Cloud, e-posta gönderim hizmetleri) ile hizmetin sunumu için</li>
        <li>Kullanıcının açık talebi veya rızası ile paylaşılan diğer entegrasyonlar</li>
      </ul>

      <h2>7. Güvenlik Önlemleri</h2>
      <ul>
        <li>HTTPS / TLS şifreli iletişim, statik veride şifreleme</li>
        <li>Personel erişim logları, rol bazlı yetkilendirme</li>
        <li>Günlük otomatik yedekleme, 30 gün geri yükleme imkânı</li>
        <li>Düzenli güvenlik testleri ve yazılım güncellemeleri</li>
      </ul>

      <h2>8. Çerezler</h2>
      <p>
        Hizmetin kullanılabilmesi için zorunlu olan oturum çerezleri ve performans çerezleri
        kullanılmaktadır. Detaylı bilgi için <a href="/yasal/cerez">Çerez Politikası</a> sayfasını
        inceleyebilirsiniz.
      </p>

      <h2>9. Haklarınız</h2>
      <p>
        KVKK m. 11 ve GDPR m. 15-22 kapsamında; verilerinize erişim, düzeltme, silme, işlemeye itiraz,
        veri taşınabilirliği ve şikâyet hakkınız bulunmaktadır. Talepleriniz için{" "}
        <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a> adresine yazabilirsiniz.
      </p>

      <h2>10. İletişim</h2>
      <p>
        Bu Gizlilik Politikası ile ilgili tüm sorularınız için:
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
