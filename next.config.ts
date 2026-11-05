import type { NextConfig } from "next";
import { BASE_PATH } from "./src/lib/base-path";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  basePath: BASE_PATH,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/", destination: BASE_PATH, basePath: false, permanent: false },
      ...["album", "dedicatorias", "quiz", "perfil", "admin"].map((page) => ({
        source: `/${page}`,
        destination: `${BASE_PATH}/${page}`,
        basePath: false as const,
        permanent: false,
      })),
      ...["/anecdotas", "/ranking", `${BASE_PATH}/anecdotas`, `${BASE_PATH}/ranking`].map((source) => ({
        source,
        destination: `${BASE_PATH}/dedicatorias`,
        basePath: false as const,
        permanent: false,
      })),
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
