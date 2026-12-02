import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

export const alt = BRAND.agencyName;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public", BRAND.logo.replace(/^\//, "")), "base64");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #000000 0%, #161412 58%, #3a2c08 100%)",
          padding: 84,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            border: "2px solid rgba(227, 179, 65, 0.55)",
            borderRadius: 32,
            background: "rgba(0, 0, 0, 0.28)",
          }}
        >
          <img
            alt={BRAND.agencyName}
            src={`data:image/png;base64,${logo}`}
            style={{ width: 620, height: "auto", objectFit: "contain" }}
          />
          <div style={{ marginTop: 34, color: "#f5d27a", fontSize: 34, fontWeight: 600 }}>
            {BRAND.slogan}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
