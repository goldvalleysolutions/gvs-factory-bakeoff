import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image builds a standalone server; local `npm start` uses next start.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
