const env: Record<string, string | undefined> | undefined = globalThis.process?.env;
const isTest: boolean = env?.NODE_ENV === "test" || !!env?.TEST;

if (!isTest) {
  console.warn(
    "FastNode runtime imports detected without a builder or FastNode plugin. A stub implementation will be used."
  );
}
