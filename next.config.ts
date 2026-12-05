import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

/**
 * The customer catalogue is served publicly at https://ayashablooms.com/catalog: the brand
 * website (repo ayasha-blooms-website) proxies /catalog/* and /ops-assets/* to this app and
 * marks those requests with the header below. Direct visits to app.ayashablooms.com/catalog
 * (no header) are redirected there, so the app domain stays internal (staff only).
 */
const PUBLIC_SITE = "https://ayashablooms.com";
const PROXY_HEADER = "x-ayasha-site";
const fromAppDomainDirectly = {
  has: [{ type: "host" as const, value: "app.ayashablooms.com" }],
  // Proxied requests carry the header (and a `_via` query param as a fallback marker).
  missing: [
    { type: "header" as const, key: PROXY_HEADER },
    { type: "query" as const, key: "_via" },
  ],
};

const nextConfig: NextConfig = {
  // Unique asset path so this app's JS/CSS/fonts still load when its pages are shown through
  // ayashablooms.com (the website has its own /_next). Next 15 serves this prefix itself.
  assetPrefix: "/ops-assets",
  experimental: {
    serverActions: {
      // Resit bayaran dan gambar produk dimuat naik melalui server action (had 5MB dalam kod).
      bodySizeLimit: "6mb",
      // Catalogue order form posts from ayashablooms.com (proxied), so allow that origin.
      allowedOrigins: ["ayashablooms.com", "www.ayashablooms.com", "app.ayashablooms.com"],
    },
  },
  images: {
    // Gambar produk dari bucket awam Supabase "produk".
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/produk/**`)] : [],
  },
  async redirects() {
    return [
      // Customer catalogue now lives on the brand website (5 Dec 2026)
      { source: "/catalog", destination: `${PUBLIC_SITE}/catalog`, permanent: false, ...fromAppDomainDirectly },
      { source: "/catalog/builder", destination: `${PUBLIC_SITE}/catalog`, permanent: false, ...fromAppDomainDirectly },
      { source: "/catalog/:path*", destination: `${PUBLIC_SITE}/catalog/:path*`, permanent: false, ...fromAppDomainDirectly },
      { source: "/katalog/terima-kasih/:id", destination: `${PUBLIC_SITE}/catalog/thank-you/:id`, permanent: false, ...fromAppDomainDirectly },
      { source: "/katalog", destination: `${PUBLIC_SITE}/catalog`, permanent: false, ...fromAppDomainDirectly },
      { source: "/katalog/:slug", destination: `${PUBLIC_SITE}/catalog/:slug`, permanent: false, ...fromAppDomainDirectly },
      { source: "/catalogue", destination: `${PUBLIC_SITE}/catalog`, permanent: false, ...fromAppDomainDirectly },
      { source: "/catalogue/:path*", destination: `${PUBLIC_SITE}/catalog/:path*`, permanent: false, ...fromAppDomainDirectly },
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
