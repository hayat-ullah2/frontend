import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow loading the dev server (JS/HMR chunks) from LAN origins, not just
  // localhost. Without this, opening the app via a machine IP (e.g. from a
  // phone, or the VS Code browser) serves the HTML but blocks the client
  // bundle — the page renders but never hydrates, so nothing is clickable.
  // NB: matched by exact string or per-segment "*" wildcard (not CIDR).
  allowedDevOrigins: [
    "172.18.96.1",
    "172.18.*.*",
    "192.168.*.*",
    "10.*.*.*",
  ],
  images: {
    // Admins can paste an arbitrary cover / OG image URL, so we allow any HTTPS
    // host rather than break on each new one (e.g. images.pexels.com). Uploads
    // still go to Cloudinary. If you'd rather lock this down, replace the
    // wildcard with an explicit list of the hosts you actually use.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // Permanent (308) redirects for retired/renamed/404 URLs found in Search
  // Console. EVERY source below was verified to currently 404, and EVERY
  // destination was verified to currently return 200 — a redirect to a dead
  // page is worse than the original 404 (it hides the error behind a hop).
  // Stop the Next.js image-optimization proxy from being indexed. GSC was
  // indexing `/_next/image?url=…` URLs; a noindex response header keeps them
  // out of the index even if a crawler reaches them. (robots.ts also disallows
  // the path, but a disallowed URL can still be indexed if linked — the header
  // is the belt-and-suspenders fix.)
  async headers() {
    return [
      {
        source: "/_next/image",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return [
      // ── Canonical host: www → apex, 308 permanent ──────────────────────
      // Catches any request arriving on the www host and permanently sends it
      // to the bare domain. NOTE: if Vercel is configured to redirect the www
      // domain at the platform edge (default is a 307), that fires *before*
      // this rule — set www to a 308/permanent redirect in Vercel → Domains,
      // or point www at the app so this rule applies.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.nexversal.com" }],
        destination: "https://nexversal.com/:path*",
        permanent: true,
      },

      // ── Casing / concatenation typos ───────────────────────────────────
      { source: "/Home", destination: "/", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/aboutAbout", destination: "/about", permanent: true },
      { source: "/contactContact", destination: "/contact", permanent: true },
      {
        source: "/category/comparisonsComparisons",
        destination: "/category/comparisons",
        permanent: true,
      },

      // ── Dead category URLs → closest live index ────────────────────────
      { source: "/category/artificial-intelligence", destination: "/blog", permanent: true },
      {
        source: "/category/education",
        destination: "/blog/best-ai-tools-for-students",
        permanent: true,
      },

      // ── Video listicles → the live video guide ─────────────────────────
      // NOTE: the old target `best-ai-tools-for-text-to-video-generators` is
      // itself a 404, so all of these point DIRECTLY at the live article
      // `ai-tools-for-a-video-generator` (one hop, no redirect chain).
      {
        source: "/blog/best-ai-tools-for-a-video-generator",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/blog/best-ai-video-generators-for-creators-in-2026",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/blog/best-ai-tools-for-text-to-video-generators",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/blog/ai-tools-for-text-to-video-generators",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },

      // ── High-impression renamed slug ───────────────────────────────────
      {
        source: "/blog/the-best-chatgpt-alternatives-worth-trying",
        destination: "/blog/chatgpt-alternatives",
        permanent: true,
      },

      // ── Kepler / developer tooling ─────────────────────────────────────
      {
        source: "/blog/kepler-vs-github-copilot",
        destination: "/blog/kepler-ai-coding",
        permanent: true,
      },
      // CORRECTED: the SEO doc's target `setup-gitkraken-kepler` is a 404;
      // the real article slug is `gitkraken-kepler-tutorial`.
      {
        source: "/blog/gitkraken-kepler",
        destination: "/blog/gitkraken-kepler-tutorial",
        permanent: true,
      },
      {
        source: "/blog/the-self-taught-engineers-curriculum",
        destination: "/blog/best-free-ai-tools-for-coding-2026",
        permanent: true,
      },

      // ── SEO / search-marketing intent → SEO pillar ─────────────────────
      {
        source: "/blog/seo-in-the-age-of-answer-engines",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/blog/search-marketing-course",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/blog/how-to-learn-seo-at-home-for-free-complete-2026-roadmap",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/blog/key-takeaways-for-mastering-rankings",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },

      // ── LLM / business / template dummy pages ──────────────────────────
      {
        source: "/blog/the-quiet-revolution-of-agentic-llms",
        destination: "/blog/chatgpt-vs-claude-vs-gemini-which-should-you-use",
        permanent: true,
      },
      {
        source: "/blog/why-pricing-is-strategy-not-a-number",
        destination: "/blog/ai-tools-for-small-business",
        permanent: true,
      },
      { source: "/blog/future-of-artificial-intelligence-2026", destination: "/blog", permanent: true },
      { source: "/blog/the-anatomy-of-a-supply-chain-attack", destination: "/blog", permanent: true },
      { source: "/blog/designing-with-restraint", destination: "/blog", permanent: true },

      // ── Root-level legacy URLs (no /blog/ prefix) from GSC ─────────────
      // Same dead slugs as above but served at the site root (pre-/blog/
      // structure). All 16 verified to currently 404; destinations verified
      // 200. Kept separate from the /blog/-prefixed entries above.
      {
        source: "/the-best-chatgpt-alternatives-worth-trying",
        destination: "/blog/chatgpt-alternatives",
        permanent: true,
      },
      {
        source: "/best-ai-tools-for-text-to-video-generators",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/ai-tools-for-text-to-video-generators",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/best-ai-video-generators-for-creators-in-2026",
        destination: "/blog/ai-tools-for-a-video-generator",
        permanent: true,
      },
      {
        source: "/kepler-vs-github-copilot",
        destination: "/blog/kepler-ai-coding",
        permanent: true,
      },
      {
        source: "/gitkraken-kepler",
        destination: "/blog/gitkraken-kepler-tutorial",
        permanent: true,
      },
      {
        source: "/seo-in-the-age-of-answer-engines",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/search-marketing-course",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/how-to-learn-seo-at-home-for-free-complete-2026-roadmap",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/key-takeaways-for-mastering-rankings",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      { source: "/future-of-artificial-intelligence-2026", destination: "/blog", permanent: true },
      { source: "/the-anatomy-of-a-supply-chain-attack", destination: "/blog", permanent: true },
      { source: "/designing-with-restraint", destination: "/blog", permanent: true },
      {
        source: "/the-self-taught-engineers-curriculum",
        destination: "/blog/best-free-ai-tools-for-coding-2026",
        permanent: true,
      },
      {
        source: "/the-quiet-revolution-of-agentic-llms",
        destination: "/blog/chatgpt-vs-claude-vs-gemini-which-should-you-use",
        permanent: true,
      },
      {
        source: "/why-pricing-is-strategy-not-a-number",
        destination: "/blog/ai-tools-for-small-business",
        permanent: true,
      },

      // ── Newly confirmed 404 blog URLs from the SEO team ───────────────
      // Destinations are live published articles.
      {
        source: "/blog/kepler-vs-cursor",
        destination: "/blog/kepler-ai-coding",
        permanent: true,
      },

      // ── GPT-6 Astra: dead sub-URLs → the live Astra article ───────────
      // `/blog/gpt-6-astra` and `/blog/gpt-6-astra-pricing` were linked
      // internally but never published as their own pages (both verified
      // 404). The live, canonical Astra article is `gpt-6-astra-features`
      // (verified 200). Internal links in the source articles are also
      // repointed directly, so these redirects only backstop external/GSC
      // hits — no internal link should rely on the hop.
      {
        source: "/blog/gpt-6-astra",
        destination: "/blog/gpt-6-astra-features",
        permanent: true,
      },
      {
        source: "/blog/gpt-6-astra-pricing",
        destination: "/blog/gpt-6-astra-features",
        permanent: true,
      },
      {
        source: "/blog/kepler-developer-tools",
        destination: "/blog/kepler-ai-coding",
        permanent: true,
      },
      {
        source: "/blog/setup-gitkraken-kepler",
        destination: "/blog/gitkraken-kepler-tutorial",
        permanent: true,
      },
      {
        source: "/blog/gitkraken-for-teams",
        destination: "/blog/gitkraken-kepler-tutorial",
        permanent: true,
      },
      {
        source: "/blog/10-best-ai-seo-tools-in-2026",
        destination: "/blog/best-ai-seo-tools",
        permanent: true,
      },
      {
        source: "/blog/7-best-free-ai-image-generators-no-watermark",
        destination: "/blog/ai-image-generator-pricing",
        permanent: true,
      },
      {
        source: "/blog/best-ai-note-takers-for-meetings-compared",
        destination: "/blog/google-notebooklm-review",
        permanent: true,
      },
      {
        source: "/blog/10-ai-tools-every-small-business-should-use",
        destination: "/blog/ai-tools-for-small-business",
        permanent: true,
      },
      {
        source: "/blog/how-to-automate-your-inbox-with-ai-step-by-step",
        destination: "/blog/automate-your-inbox-with-ai",
        permanent: true,
      },
      {
        source: "/blog/best-free-ai-productivity-tools-in-2026",
        destination: "/blog/free-ai-productivity-tools",
        permanent: true,
      },
      {
        source: "/blog/ideogram-4-0-vs-nano-banana-2",
        destination: "/blog/ideogram-v4-vs-nano-banana-2",
        permanent: true,
      },
      {
        source: "/blog/flux-2-vs-midjourney-for-product-photos",
        destination: "/blog/flux2-vs-midjourney-for-product-photos",
        permanent: true,
      },
      {
        source: "/blog/-gpt-image-2-vs-nano-banana-pro",
        destination: "/blog/gpt-image-2-vs-nano-banana-pro",
        permanent: true,
      },
      {
        source: "/blog/github-copilot-vs-cursor-the-honest-comparison",
        destination: "/blog/github-copilot-vs-cursor",
        permanent: true,
      },
      {
        source: "/blog/the-9-best-ai-writing-tools-in-2026-tested",
        destination: "/blog/the-9-best-ai-writing-tools-in-2026",
        permanent: true,
      },

      // ── Raw DB ObjectId author URL → clean author slug ─────────────────
      // GSC indexed `/author/<objectId>`. 301 it to the human-readable slug
      // so the ugly id URL drops out of the index and consolidates.
      {
        source: "/author/6a3ec6461d41aa9e2011d07e",
        destination: "/author/hayat-ullah",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
