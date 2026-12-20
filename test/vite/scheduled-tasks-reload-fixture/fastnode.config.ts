import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: "./",
  experimental: { tasks: true },
  scheduledTasks: { "* * * * * *": ["tick"] },
});
