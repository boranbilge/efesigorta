/**
 * CommonJS config — Firebase web frameworks adaptörü `next.config.ts`'i runtime'da
 * `{ __esModule, default }` olarak sarmalayıp gerçek ayarları yok sayıyordu
 * (serverExternalPackages uygulanmıyor → firebase-admin external'ı çözülemiyordu).
 * `module.exports` ile düz nesne döndüğünde hem build hem runtime config'i doğru okur.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // firebase-admin server-side only; bundle'a sokmadan Cloud Function runtime'da require et
  serverExternalPackages: ["firebase-admin"],
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
