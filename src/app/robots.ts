import type { MetadataRoute } from "next";
import { SITE_URL, absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Block app chrome + affiliate redirect endpoints (/go, /out — 30x
        // hops with no indexable content) and the Next image-optimization
        // proxy. NOTE: `X-Robots-Tag: noindex` via next.config `headers()` does
        // NOT reach `/_next/image` on Vercel — that route is served by Vercel's
        // edge Image Optimization and bypasses the Next headers config (verified
        // live: 200 image/jpeg, no X-Robots-Tag). So a robots `Disallow` is the
        // only effective lever here to keep those proxy URLs out of the index.
        disallow: [
          "/admin",
          "/api",
          "/go",
          "/out",
          "/_next/image",
          "/login",
          "/signup",
          "/account",
        ],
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
