import { defineConfig } from "vite";

export default defineConfig({
  // Relative, so the same build runs from a sub-path (GitHub Pages) and inside the Electron app.
  base: "./",
  // cubing.js runs its scrambler and solver in module workers
  worker: { format: "es" },
  optimizeDeps: { exclude: ["cubing"] },
  build: {
    target: "es2022",
    // The cubing.js worker shares chunks with the page. Keep everything it loads free of
    // DOM-only code: no preload helper, and the library in chunks of its own, away from the app entry.
    modulePreload: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "cubing", test: /node_modules[\/]cubing[\/]/ }],
        },
      },
    },
  },
});
