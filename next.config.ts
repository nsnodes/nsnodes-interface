import type { NextConfig } from "next";

const isStagingEnv =
  process.env.NSNODES_ENV === "staging" ||
  process.env.VERCEL_ENV === "preview" ||
  process.env.NEXT_PUBLIC_SITE_ENV === "staging";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'qdzjcvbsfmznakbmfwfc.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      // Keep Airtable for backwards compatibility during transition
      {
        protocol: 'https',
        hostname: 'dl.airtable.com',
      },
      {
        protocol: 'https',
        hostname: '*.airtableusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'substackcdn.com',
      },
      {
        protocol: 'https',
        hostname: 'unavatar.io',
      },
    ],
  },
  // Society slugs follow the scraper's rules since Dec 2026 ("The Mu" -> the-mu,
  // "Don't Die" -> dont-die). Keep the old URLs working.
  async redirects() {
    const moved: [string, string][] = [
      ["don-t-die", "dont-die"],
      ["freeth-m", "freethm"],
      ["bitcoin-district", "the-bitcoin-district"],
      ["anthem-initiative", "the-anthem-initiative"],
      ["spacers-guild", "the-spacers-guild"],
      ["mu", "the-mu"],
      ["sovereign-network", "the-sovereign-network"],
      ["build-republic", "buildrepublic"],
      // Renamed in Supabase, Dec 2026: Netx State -> NetX Gen (netxgen.world).
      ["netx-state", "netx-gen"],
      // Renamed Dec 2026: Our World Game -> OASIS Omniverse (oasisomniverse.one).
      ["our-world-game", "oasis-omniverse"],
    ];
    return moved.map(([from, to]) => ({
      source: `/societies/${from}`,
      destination: `/societies/${to}`,
      permanent: true,
    }));
  },
  async headers() {
    if (!isStagingEnv) return [];
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
