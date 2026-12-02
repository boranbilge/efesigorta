import { BRAND } from "@/config/brand";

/**
 * Efe Sigorta Smart Bot (Fallback from Vertex AI)
 * Bu modül, Google Cloud Vertex API zorluklarını (Fatura / Blaze gereksinimlerini) aşmak amacıyla,
 * sistemin özelliklerini bilen ve kullanıcılara dinamik, akıllı rehberlik sağlayan yerel bir kural motoru içerir.
 */

const getSmartResponse = (msg: string): string => {
  const m = msg.toLowerCase();

  // Selamlaşma
  if (m.match(/merhaba|selam|nasılsın|hey|naber|selamlar/)) {
    return `Merhaba! Size ${BRAND.name}'da nasıl yardımcı olabilirim? Müşteri işlemleri, poliçe yenilemeleri, hasar veya tahsilat gibi konular hakkında sorular sorabilirsiniz.`;
  }
  
  // Poliçe ve Zeyil
  if (m.includes("poliçe") && m.includes("ekle")) {
    return "Yeni bir poliçe eklemek için 'Poliçeler' modülünden 'Poliçe Ekle' butonuna tıklayabilirsiniz. Formu doldurduğunuz an hem finansal (komisyon) hem de portföy verileriniz otomatik işlenir.";
  }
  if (m.includes("zeyil")) {
    return "Mevcut poliçeler üzerinden 'Zeyil' oluşturmak için Poliçeler listenizde ilgili poliçenin sağındaki (...) menüsüne tıklayıp 'Zeyil Düzenle' seçeneğini seçebilirsiniz.";
  }

  // Müşteriler
  if (m.includes("müşteri") && (m.includes("ekle") || m.includes("nasıl"))) {
    return "Sol menüdeki 'Müşteriler' sekmesine girerek, sayfanın sağ üstündeki 'Yeni Müşteri Ekle' veya hızlı ekleme butonlarıyla yeni kayıt açabilirsiniz. Bireysel veya kurumsal seçimi yapmayı unutmayın!";
  }
  if (m.includes("excel") || m.includes("dışa aktar")) {
    return "Müşterilerinizi Excel (csv) veya PDF formatında dışa aktarmak için Müşteri Yönetimi (CRM) sayfasındaki araç çubuğunda bulunan 'Excel' veya 'PDF' tuşlarına basmanız yeterlidir.";
  }

  // Hasar
  if (m.includes("hasar") || m.includes("kaza")) {
    return "Hasar takibi için 'Hasarlar' menüsüne gidin. Oraya eksper, dosya numarası ve plaka belirterek yeni 'İhbar' kaydı açabilirsiniz.";
  }

  // Finans ve Mutabakat
  if (m.includes("mutabakat") || m.includes("komisyon") || m.includes("temsilci")) {
    return "Satış danışmanlarınız ve personelleriniz için komisyon takibini 'Finans & Raporlar' altında bulunan 'Mutabakat' sekmesinden görüntüleyebilirsiniz. Üretim netlerine göre sistem otomatik hak ediş çıkartır.";
  }
  
  if (m.includes("şifre") || m.includes("kullanıcı") || m.includes("yetki") || m.includes("personel")) {
    return "Kullanıcı yönetimi 'Ayarlar' modülündedir. Yeni bir personeli oradaki davet ekranından ekleyerek sistem şifresini belirleyebilir ve yetki (Muhasebe, Admin vs) verebilirsiniz.";
  }

  return `Bu konuda tam olarak ne yapmak istediğinizi anlayamadım. ${BRAND.name}'da bir şeyler eklemek, raporlamak veya değiştirmek mi istiyorsunuz? Anahtar kelimeler kullanarak (Örn: 'müşteri ekleme nasıl yapılır?' veya 'poliçe excel aktarımı') daha net yardımcı olabilirim.`;
};

export const sendMessageToAI = async (message: string) => {
  // Simulate network delay to make it feel natural
  await new Promise(resolve => setTimeout(resolve, 800));
  
  try {
    return getSmartResponse(message);
  } catch (error) {
    console.error("AI Assistant Error:", error);
    throw new Error("Sistem yanıt verirken hata oluşturdu.");
  }
};
