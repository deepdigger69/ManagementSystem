import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: { position: "bottom-right" },
  // Cache Components is off: every page here is per-user and changes often,
  // so pages render per request (classic dynamic rendering).
  experimental: {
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
  output: "export",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
