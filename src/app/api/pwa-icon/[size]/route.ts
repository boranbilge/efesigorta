import React from "react";
import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

const allowedSizes = new Set([192, 512]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const requestedSize = Number((await params).size);
  const size = allowedSizes.has(requestedSize) ? requestedSize : 192;
  const maskable = new URL(request.url).searchParams.get("maskable") === "1";
  const inset = maskable ? Math.round(size * 0.1) : 0;

  const mark = React.createElement(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#000000",
        padding: inset,
      },
    },
    React.createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: maskable ? Math.round(size * 0.18) : Math.round(size * 0.22),
          background: "linear-gradient(135deg, #000000 0%, #161412 100%)",
          color: "#e3b341",
          fontFamily: "Arial, sans-serif",
          fontSize: Math.round(size * 0.42),
          fontWeight: 900,
                    letterSpacing: Math.round(size * -0.01),
          boxShadow: `inset 0 0 0 ${Math.round(size * 0.045)}px #d4a017`,
        },
      },
      BRAND.initials,
    ),
  );

  return new ImageResponse(mark, {
    width: size,
    height: size,
    headers: {
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
