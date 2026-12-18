import { defineConfig, transformWithEsbuild } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const sourceDirectory = fileURLToPath(new URL("./src/", import.meta.url));
const jsxInJavaScript = {
  name: "quickquiz-jsx-in-javascript",
  enforce: "pre",
  async transform(code, id) {
    const filePath = id.split("?")[0];
    if (!filePath.startsWith(sourceDirectory) || !filePath.endsWith(".js")) return null;
    return transformWithEsbuild(code, filePath, { loader: "jsx", jsx: "automatic", target: "esnext" });
  },
};

export default defineConfig({
  plugins: [jsxInJavaScript, react()],
  optimizeDeps: { esbuildOptions: { loader: { ".js": "jsx" } } },
  server: { host: "0.0.0.0", port: 5173 },
});
