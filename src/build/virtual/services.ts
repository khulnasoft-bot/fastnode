import type { FastNode } from "@khulnasoft/fastnode/types";

export default function services(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/services",
    template: () => servicesTemplate(fastnode),
  };
}

export function servicesTemplate(fastnode: FastNode): string {
  const names = Object.keys(fastnode.options.services);
  const loader = fastnode._serviceLoader;
  if (!loader) {
    return `export const services = {};`;
  }

  let unbundled = false;
  const entries = names.map((name) => {
    const key = JSON.stringify(name);
    const service = loader(name);
    if ("expression" in service) {
      return `  get [${key}]() { return ${service.expression} }`;
    }
    const id = JSON.stringify(service.import);
    unbundled ||= service.bundle === false;
    return `  [${key}]: lazyService(${key}, () => ${service.bundle === false ? `importUnbundled(${id})` : `import(${id})`})`;
  });

  // A non-literal specifier is not bundled
  const importUnbundled = /* js */ `
function importUnbundled(id) {
  return import(/* webpackIgnore: true */ /* @vite-ignore */ id)
}`;

  return /* js */ `${unbundled ? importUnbundled : ""}
function lazyService(name, loader) {
  let mod
  return {
    fetch(req) {
      if (mod) { return mod.fetch(req) }
      return loader().then(_mod => {
        const m = typeof _mod.default?.fetch === "function" ? _mod.default : _mod
        if (typeof m.fetch !== "function") {
          throw new TypeError(\`[fastnode] Service "\${name}" entry does not export a \\\`fetch\\\` handler.\`)
        }
        mod ??= m
        return m.fetch(req)
      })
    }
  }
}

export const services = {
${entries.join(",\n")}
};
`;
}
