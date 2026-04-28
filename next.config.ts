import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["http://localhost:3000", "192.168.100.*"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
