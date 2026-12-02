import type { Metadata } from "next";
import { GorusmeTalepClient } from "./client";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Görüşme Talebi",
  description:
    `${BRAND.agencyName}'dan teklif veya görüşme talebinde bulunun. Aynı gün dönüş yapıyoruz.`,
};

export default function GorusmeTalepPage() {
  return <GorusmeTalepClient />;
}
