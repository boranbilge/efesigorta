import { permanentRedirect } from "next/navigation";

export default function Home() {
  // Kalıcı (308): Google ana adresi giriş sayfasıyla birleştirir
  permanentRedirect("/login");
}
