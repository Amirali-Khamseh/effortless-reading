import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Import SVGs (Material Symbols) as React components that inherit
      // the current text color and scale with font size or size-* classes.
      "*.svg": {
        loaders: [
          {
            loader: "@svgr/webpack",
            options: {
              icon: true,
              svgProps: { fill: "currentColor", "aria-hidden": "true" },
            },
          },
        ],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
