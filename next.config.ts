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
  async redirects() {
    return [
      // 3D studio removed (28 Nov 2026): send old links to the catalogue
      { source: "/catalog/builder", destination: "/catalog", permanent: false },
      // Backwards-compatible permanent redirects from legacy BM URLs to English URLs
      { source: "/katalog/terima-kasih/:id", destination: "/catalog/thank-you/:id", permanent: true },
      { source: "/katalog", destination: "/catalog", permanent: true },
      { source: "/katalog/:slug", destination: "/catalog/:slug", permanent: true },
      { source: "/catalogue", destination: "/catalog", permanent: true },
      { source: "/catalogue/:path*", destination: "/catalog/:path*", permanent: true },
      { source: "/produk/baru", destination: "/products/new", permanent: true },
      { source: "/produk", destination: "/products", permanent: true },
      { source: "/produk/:id", destination: "/products/:id", permanent: true },
      { source: "/tetapan", destination: "/settings", permanent: true },
    ];
  },
};

export default nextConfig;
