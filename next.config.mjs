import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const root = path.dirname(fileURLToPath(import.meta.url))

// GitHub Pages serves project sites from /<repo>/. The deploy workflow sets
// NEXT_PUBLIC_BASE_PATH (e.g. "/tyremate-web"); local builds use "".
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ""

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  // The desktop renderer never ran under StrictMode; double-invoked effects
  // would duplicate backend calls (e.g. notification polling).
  reactStrictMode: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  turbopack: {
    resolveAlias: {
      electron: "./backend/platform/electron.js",
      crypto: "./web/shared/emptyModule.js",
      "node:crypto": "./web/shared/emptyModule.js",
      fs: "./web/shared/emptyModule.js",
      path: "path-browserify",
      events: "events",
    },
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      // The backend still does require("electron"); point it at the web shim.
      electron: path.join(root, "backend/platform/electron.js"),
      // bcryptjs imports Node's "crypto" only as a fallback for platforms without
      // Web Crypto. Next.js would otherwise bundle crypto-browserify (~325 KB) as
      // a chunk the backend worker must load before it can start; an alias
      // (unlike resolve.fallback) cannot be overridden by Next's module rules.
      crypto: false,
      "node:crypto": false,
    }
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      crypto: false,
      path: require.resolve("path-browserify"),
      events: require.resolve("events/"),
    }
    return config
  },
}

export default nextConfig
