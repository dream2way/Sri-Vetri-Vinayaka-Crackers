import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/**": ["./prisma/dev.db", "./src/generated/prisma/**/*"],
  },
};

export default nextConfig;
