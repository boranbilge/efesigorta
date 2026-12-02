import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #000000 0%, #161412 100%)",
          borderRadius: 36,
          color: "#e3b341",
          fontFamily: "Arial, sans-serif",
          fontSize: 84,
          fontWeight: 900,
          letterSpacing: -2,
          boxShadow: "inset 0 0 0 8px #d4a017",
        }}
      >
        {BRAND.initials}
      </div>
    ),
    { ...size }
  );
}
