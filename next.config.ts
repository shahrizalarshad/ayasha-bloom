import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  experimental: {
    // Resit bayaran dan gambar produk dimuat naik melalui server action (had 5MB dalam kod).
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    // Gambar produk dari bucket awam Supabase "produk".
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/produk/**`)] : [],
  },
};

export default nextConfig;
