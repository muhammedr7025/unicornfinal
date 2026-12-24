import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: '*.supabase.co' },
    ],
  },
  serverExternalPackages: ['@react-pdf/renderer', 'xlsx', 'exceljs'],
};

export default nextConfig;
