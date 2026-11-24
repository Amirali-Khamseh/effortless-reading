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
      // Import Material Symbols as React components that inherit the current
      // text color and scale with font size or size-* classes. Other SVGs
      // (such as those referenced by the PDF.js viewer styles) stay assets.
      "*.svg": {
        condition: { path: /@material-symbols\/svg-400\// },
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
