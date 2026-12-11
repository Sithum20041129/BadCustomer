import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack: (config, { dev }) => {
    // Prevent OneDrive file-sync locks from breaking webpack disk cache renames in dev
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
