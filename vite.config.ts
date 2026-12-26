import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],

  // For a browser this package gives a build that needs a document, which the worker that reads long texts has not: the
  // one for Node is plain.
  resolve: {
    alias: {
      "decode-named-character-reference": fileURLToPath(
        import.meta.resolve("decode-named-character-reference"),
      ),
    },
  },
  // Tauri replaces this placeholder in the served page with the nonce its content policy gives to styles, so styles
  // added while the app runs can carry it. Vite writes it into a `<meta property="csp-nonce">` tag.
  html: { cspNonce: "__TAURI_STYLE_NONCE__" },
  // The content policy allows no `data:` addresses, so no asset is inlined as one.
  build: { assetsInlineLimit: 0 },

  // Vite would clear the errors of the Rust build.
  clearScreen: false,
  // Tauri expects this port.
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**", "**/crates/**", "**/target/**"] },
  },
  test: {
    environment: "jsdom",
    // Without it a test would read every CSS file as empty.
    css: true,
    setupFiles: ["src/test-setup.ts"],
    include: [
      "src/**/*.test.{ts,tsx}",
      "eslint.config.test.ts",
      "workflows.test.ts",
      "dependencies.test.ts",
    ],
  },
});
