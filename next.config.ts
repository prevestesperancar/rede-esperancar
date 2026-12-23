import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        // Cloudflare R2, onde ficam os arquivos enviados pelo sistema.
        protocol: "https",
        hostname: "pub-613bedb40b50465cbf61c25bf5469e08.r2.dev",
      },
    ],
  },
};

export default nextConfig;
