import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Both of these make `next dev` write an AGENTS.md file.
  agentRules: false,
  experimental: { agentUpgrade: false },
  allowedDevOrigins: ["http://localhost:3000", "192.168.100.*"],
  images: {
    // Keep resized photos for 31 days, so hosts that charge per resize do each one rarely.
    // To replace a photo sooner, give the new file a new name.
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
};

export default nextConfig;
