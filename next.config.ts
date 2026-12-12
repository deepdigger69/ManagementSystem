import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: { position: "bottom-right" },
  // Teammates open the dev server from other laptops by its LAN address (e.g. http://10.1.102.12:3000).
  // Next.js 16 blocks dev resources for any host that isn't localhost, which breaks the page's
  // live updates there (badges, bell, lists stop refreshing). Allow private-network addresses.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*", "*.local"],
  // Cache Components is off: every page here is per-user and changes often,
  // so pages render per request (classic dynamic rendering).
  experimental: {
    // Sidebar links prefetch whole pages (instant clicks). Keep those copies short-lived:
    // 30 s, matching PREFETCH_FRESH_MS in src/components/live-refresh.tsx.
    staleTimes: { static: 30 },
    authInterrupts: true, // enables forbidden() / unauthorized()
    serverActions: {
      bodySizeLimit: "6mb", // resume PDFs up to 5 MB (limit enforced in src/lib/storage.ts)
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
