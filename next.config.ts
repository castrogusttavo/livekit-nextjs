import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Small self-contained build, used by the Docker image.
  output: "standalone",
};

export default nextConfig;
