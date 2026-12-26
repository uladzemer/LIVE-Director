import { defineConfig } from "vite";

export default defineConfig({
  // The built simulator may also run under a subdirectory on a static server.
  base: "./",
  server: { watch: { ignored: ["**/raw/**", "**/preview/*.zip"] } },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Cache the renderer and geometry independently of the scenarios.
          groups: [
            {
              name: "three-core",
              test: /three[/\\]build[/\\]three\.core\.js$/,
            },
            {
              name: "three-webgl",
              test: /three[/\\]build[/\\]three\.module\.js$/,
            },
          ],
        },
      },
    },
  },
});
