import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This project may sit next to another lockfile, so pin the Turbopack root
  // to the app directory and enable the Tailwind v4 loader explicitly.
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["exceljs", "pdf-lib", "web-push"],
  experimental: {
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
