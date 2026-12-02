import type { Metadata } from "next";
import { CustomerPortalApp } from "@/components/customer-portal/customer-portal-app";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Müşteri Portalı",
  description: `${BRAND.name} müşterileri için poliçe, ödeme, hasar ve belge self servis portalı.`,
};

export default function PortalPage() {
  return <CustomerPortalApp />;
}
