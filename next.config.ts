import type { NextConfig } from "next";

/**
 * Books are untrusted. The reader already leaves out anything in a book that
 * would load from another site; this has the browser refuse it as well.
 * Images, fonts and media come only from the app or from the open book.
 */
const contentSecurityPolicy = [
  "img-src 'self' blob: data:",
  "font-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
    ];
  },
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
