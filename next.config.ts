import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Netlify exposes SITE_ID during the build; bake it in so the Super Admin
  // "Clone Project" tool always knows which project to copy at runtime.
  env: { CLONE_SOURCE_SITE_ID: process.env.SITE_ID || "" },
};

export default nextConfig;
