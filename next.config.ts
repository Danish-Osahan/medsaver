import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: import.meta.dirname },
  // ensure the raw ingest data file ships with the cron route's serverless bundle
  outputFileTracingIncludes: { "/api/cron/ingest": ["./data/**/*"] },
};

export default nextConfig;
