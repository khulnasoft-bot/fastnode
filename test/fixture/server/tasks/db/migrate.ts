import { defineTask } from "@khulnasoft/fastnode/task";

export default defineTask({
  meta: {
    description: "Run database migrations",
  },
  run() {
    return { result: "Success" };
  },
});
