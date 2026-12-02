import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

export const dynamic = "force-static";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 14,
          color: "#e3b341",
          fontFamily: "Arial, sans-serif",
          fontSize: 30,
          fontWeight: 900,
                    letterSpacing: -1,
          boxShadow: "inset 0 0 0 3px #d4a017",
        }}
      >
        {BRAND.initials}
      </div>
    ),
    { ...size }
  );
}
