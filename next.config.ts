import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Resit bayaran dimuat naik melalui server action (had 5MB dalam kod).
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
