"use client";

import Script from "next/script";

/**
 * Monetag MultiTag loader for nexversal.com (zone 326978), mounted once in the
 * root layout so it runs site-wide.
 *
 * NB: the downloadable Monetag service-worker file was deliberately NOT
 * installed, so this runs MultiTag WITHOUT browser push notifications (the most
 * intrusive format + a permanent "Allow notifications" prompt). The other
 * MultiTag formats (pop-under / interstitial / in-page push / vignette) still
 * serve. Gated to production so ads never load in local dev / previews noise.
 */
export default function MonetagScript() {
  if (process.env.NODE_ENV !== "production") return null;

  return (
    <Script
      id="monetag-multitag"
      strategy="afterInteractive"
      src="https://quge5.com/88/tag.min.js"
      data-zone="326978"
      data-cfasync="false"
    />
  );
}
