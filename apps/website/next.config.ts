import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site is fully static: `next build` writes plain files to ./out that
  // any static host can serve. There is no server and no backend.
  output: "export",
  // Set when the site is served from a sub-path, e.g. "/offgrid" on GitHub Pages. Empty at a domain root.
  basePath: process.env.SITE_BASE_PATH || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ["@offgrid/conversation-engine", "@offgrid/design-tokens", "@offgrid/model-manager", "@offgrid/shared-types"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
