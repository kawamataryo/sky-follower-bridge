import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    alias: [
      { find: /^~/, replacement: fileURLToPath(new URL("./src/", import.meta.url)) },
    ],
    setupFiles: ['./src/testSetup.ts'],
    environment: 'happy-dom',
  },
});
