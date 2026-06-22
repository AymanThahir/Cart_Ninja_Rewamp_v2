import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const isMock = process.env.DEV_MOCK === "true";

// Related: https://github.com/remix-run/remix/issues/2835#issuecomment-1144102176
// Replace the HOST env var with SHOPIFY_APP_URL so that it doesn't break the Vite server.
// The CLI will eventually stop passing in HOST,
// so we can remove this workaround after the next major release.
if (
  process.env.HOST &&
  (!process.env.SHOPIFY_APP_URL ||
    process.env.SHOPIFY_APP_URL === process.env.HOST)
) {
  process.env.SHOPIFY_APP_URL = process.env.HOST;
  delete process.env.HOST;
}

const host = new URL(process.env.SHOPIFY_APP_URL || "http://localhost")
  .hostname;
let hmrConfig;

if (host === "localhost") {
  hmrConfig = {
    protocol: "ws",
    host: "localhost",
    port: 64999,
    clientPort: 64999,
  };
} else {
  hmrConfig = {
    protocol: "wss",
    host: host,
    port: parseInt(process.env.FRONTEND_PORT) || 8002,
    clientPort: 443,
  };
}

// Vite plugin that rewires server modules to lightweight mocks when DEV_MOCK=true.
// Uses resolveId (pre-resolution) so it intercepts both relative and absolute imports
// in both client and SSR contexts.
function devMockPlugin() {
  if (!isMock) return { name: "dev-mock-disabled" };

  const localMap = {
    "shopify.server": path.resolve(__dirname, "app/mocks/shopify.server.dev.js"),
    "db.server": path.resolve(__dirname, "app/mocks/db.server.dev.js"),
  };
  const pkgMap = {
    "@shopify/shopify-app-react-router/react":   path.resolve(__dirname, "app/mocks/shopify-app-react.dev.jsx"),
    "@shopify/shopify-app-react-router/server":  path.resolve(__dirname, "app/mocks/shopify-app-server.dev.js"),
    "@shopify/app-bridge-react":                 path.resolve(__dirname, "app/mocks/shopify-app-bridge-react.dev.jsx"),
  };

  return {
    name: "dev-mock",
    enforce: "pre",
    resolveId(source) {
      // Package aliases (exact match)
      if (pkgMap[source]) return pkgMap[source];

      // Local file aliases: match any import whose basename is shopify.server or db.server
      for (const [basename, replacement] of Object.entries(localMap)) {
        const normalized = source.replace(/\.js$/, "").replace(/\.ts$/, "");
        if (normalized === `./${basename}` || normalized === `../${basename}` || normalized.endsWith(`/${basename}`)) {
          return replacement;
        }
      }
      return null;
    },
  };
}

export default defineConfig({
  server: {
    allowedHosts: [host],
    cors: {
      preflightContinue: true,
    },
    port: Number(process.env.PORT || 3000),
    hmr: hmrConfig,
    fs: {
      // See https://vitejs.dev/config/server-options.html#server-fs-allow for more information
      allow: ["app", "node_modules"],
    },
  },
  plugins: [devMockPlugin(), reactRouter(), tsconfigPaths()],
  build: {
    assetsInlineLimit: 0,
  },
  optimizeDeps: {
    include: ["@shopify/app-bridge-react"],
  },
  ...(isMock && {
    ssr: {
      // Force these through the Vite plugin resolveId so our mocks intercept them in SSR too
      noExternal: [
        "@shopify/shopify-app-react-router",
        "@shopify/app-bridge-react",
      ],
    },
  }),
});
