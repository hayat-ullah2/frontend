import type { MetadataRoute } from "next";
import { SITE_URL, absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Block app chrome + affiliate redirect endpoints (/go, /out — these
        // are 30x hops with no indexable content). We deliberately do NOT
        // block `/_next/image` here: to drop those proxy URLs from the index
        // Google must crawl them and see their `X-Robots-Tag: noindex`
        // (set in next.config headers()). A robots `Disallow` would prevent
        // that crawl and could leave them indexed as URL-only entries.
        disallow: ["/admin", "/api", "/go", "/out", "/login", "/signup", "/account"],
      },
      {
        // AdSense crawler — must have full access to render pages and serve
        // relevant ads. Explicitly allowed per AdSense policy.
        userAgent: "Mediapartners-Google",
        allow: "/",
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_URL,
  };
}
