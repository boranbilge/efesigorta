import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal/legal-layout";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "KVKK Aydınlatma Metni",
  description:
    `6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında ${BRAND.name} tarafından hazırlanan aydınlatma metni.`,
};

export default function KvkkPage() {
  return (
    <LegalLayout
      title="KVKK Aydınlatma Metni"
      subtitle="6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) çerçevesinde hazırlanmış aydınlatma metnimiz."
      updatedAt="9 Haziran 2026"
      current="/yasal/kvkk"
    >
      <h2>1. Veri Sorumlusu</h2>
      <p>
        İşbu Aydınlatma Metni, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10.
        maddesi kapsamında <strong>{BRAND.name}</strong> (bundan sonra "Şirket" olarak anılacaktır)
        tarafından, veri sorumlusu sıfatıyla hazırlanmıştır.
      </p>

      <h2>2. İşlenen Kişisel Veriler</h2>
      <h3>2.1. Kullanıcı (Acente Yetkilisi) Bilgileri</h3>
      <ul>
        <li><strong>Kimlik:</strong> Ad, soyad, kullanıcı adı</li>
        <li><strong>İletişim:</strong> E-posta, telefon, adres</li>
        <li><strong>Müşteri İşlem:</strong> Sözleşme, ödeme bilgisi, fatura</li>
        <li><strong>İşlem Güvenliği:</strong> IP adresi, log kaydı, oturum bilgileri</li>
      </ul>

      <h3>2.2. Veri İşleyen Sıfatıyla Tutulan Veriler</h3>
      <p>
        Acentenin son müşterilerine ait veriler (TC kimlik, telefon, poliçe bilgisi vb.) sisteme
        Acente tarafından girilir. Bu veriler bakımından <strong>veri sorumlusu Acente</strong>,
        {BRAND.name} ise <strong>veri işleyen</strong> sıfatıyla hareket eder.
      </p>

      <h2>3. Verilerin İşlenme Amaçları</h2>
      <ul>
        <li>Hizmetin sunulması ve hesabınızın yönetilmesi</li>
        <li>Sözleşmeden kaynaklı hak ve yükümlülüklerin yerine getirilmesi</li>
        <li>Yasal yükümlülüklerin (vergi, mali, KVKK) ifası</li>
        <li>Bilgi güvenliği ve denetim faaliyetlerinin yürütülmesi</li>
        <li>Müşteri ilişkileri ve teknik destek hizmetlerinin sunulması</li>
        <li>Açık rıza halinde pazarlama ve tanıtım faaliyetleri</li>
      </ul>

      <h2>4. Hukuki Sebepler</h2>
      <p>Kişisel verileriniz, KVKK m. 5/2 kapsamında aşağıdaki hukuki sebeplerle işlenir:</p>
      <ul>
        <li>Sözleşmenin kurulması ve ifası için zorunlu olması (m. 5/2-c)</li>
        <li>Hukuki yükümlülüğün yerine getirilmesi (m. 5/2-ç)</li>
        <li>Veri sorumlusunun meşru menfaati (m. 5/2-f)</li>
        <li>Açık rızanız bulunan durumlar (m. 5/1)</li>
      </ul>

      <h2>5. Verilerin Aktarımı</h2>
      <p>
        Kişisel verileriniz, hizmetin sunulması için gerekli ölçüde aşağıdaki üçüncü taraflara
        aktarılabilir:
      </p>
      <ul>
        <li><strong>Altyapı sağlayıcılar:</strong> Google Cloud — barındırma hizmeti</li>
        <li><strong>E-posta sağlayıcı:</strong> İşlemsel e-posta ve bildirim hizmeti</li>
        <li><strong>Mali müşavir / SMMM:</strong> Faturalama ve mali yükümlülükler kapsamında</li>
        <li><strong>Yasal merciler:</strong> Mahkeme kararı veya yasal talep halinde</li>
      </ul>

      <div className="callout">
        <strong>Yurt dışı aktarım:</strong> Veriler Google Cloud altyapısında saklanmaktadır. KVKK m. 9
        kapsamında veri sahibinin açık rızası ile aktarım yapılır; sözleşme imzalanmadan önce
        bilgilendirilirsiniz.
      </div>

      <h2>6. Verilerin Saklanma Süresi</h2>
      <ul>
        <li>Aktif hesap verileri: Hesap aktif kaldığı sürece saklanır.</li>
        <li>Pasif hesap verileri: Hesap kapatıldıktan sonra 30 gün.</li>
        <li>Faturalama ve mali kayıtlar: Vergi mevzuatı gereği 10 yıl.</li>
        <li>Log kayıtları: 2 yıl.</li>
      </ul>

      <h2>7. İlgili Kişinin Hakları (KVKK m. 11)</h2>
      <p>KVKK kapsamında her veri sahibinin sahip olduğu haklar şunlardır:</p>
      <ul>
        <li>Kişisel verilerinin işlenip işlenmediğini öğrenme</li>
        <li>İşlenmişse buna ilişkin bilgi talep etme</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme</li>
        <li>Yurt içinde / yurt dışında aktarıldığı üçüncü kişileri bilme</li>
        <li>Eksik / yanlış işlenmiş verilerinin düzeltilmesini isteme</li>
        <li>KVKK m. 7'de öngörülen şartlar çerçevesinde silinmesini / yok edilmesini isteme</li>
        <li>Otomatik sistemlerle analiz sonucu aleyhe sonuç çıkmasına itiraz etme</li>
        <li>Hukuka aykırı işleme nedeniyle zarara uğramışsa giderilmesini talep etme</li>
      </ul>

      <h2>8. Başvuru Yolları</h2>
      <p>
        Yukarıda sayılan haklarınızı kullanmak için aşağıdaki kanallar aracılığıyla başvurabilirsiniz:
      </p>
      <ul>
        <li>
          <strong>E-posta:</strong> <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
        </li>
        {BRAND.phoneHref && (<li>
          <strong>Telefon:</strong> <a href={BRAND.phoneHref}>{BRAND.phoneDisplay}</a>
        </li>)}
      </ul>
      <p>
        Başvurunuza en geç 30 gün içerisinde, KVKK m. 13 kapsamında ücretsiz olarak yanıt verilir.
        Talebin niteliğine göre Kurul'un belirleyebileceği tarife üzerinden ücret talep
        edilebilecektir.
      </p>
    </LegalLayout>
  );
}
