import { defineConfig } from "fastnode";

export default defineConfig({
  serverDir: "./",
  experimental: { tasks: true },
  scheduledTasks: { "* * * * * *": ["tick"] },
});
