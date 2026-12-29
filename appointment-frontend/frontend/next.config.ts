import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // On Vercel the API shares the site's address (see vercel.json), so browsers call it relatively.
  env: process.env.VERCEL && !process.env.NEXT_PUBLIC_API_URL ? { NEXT_PUBLIC_API_URL: "" } : {},
  cacheComponents: true,
  partialPrefetching: true,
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
