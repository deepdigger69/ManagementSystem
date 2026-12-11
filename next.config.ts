import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === 'production';
const repo = 'ManagementSystem';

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
  basePath: isProd ? `/${repo}` : '',
  assetPrefix: isProd ? `/${repo}/` : '',
  trailingSlash: true,             // makes /about → /about/index.html, which Pages serves well
};

export default nextConfig;
