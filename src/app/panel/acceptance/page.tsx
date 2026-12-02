import { AcceptanceDashboard } from "@/components/acceptance/acceptance-dashboard";
import { BRAND } from "@/config/brand";

export const metadata = {
  title: "Kabul Testleri",
  description: `${BRAND.name} ana modülleri için kabul senaryoları ve kanıt takip ekranı.`,
};

export default function AcceptancePage() {
  return <AcceptanceDashboard />;
}
