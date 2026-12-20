import type { FastNode } from "@khulnasoft/fastnode/types";
import { readFile } from "node:fs/promises";
import {
  compileTemplate,
  compileTemplateToString,
  hasTemplateSyntax,
  RENDER_CONTEXT_KEYS,
} from "rendu";
import { prettyPath } from "../../utils/fs.ts";

const SSR_OUTLET = "<!--ssr-outlet-->";

export default function rendererTemplate(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/renderer-template",
    template: async () => {
      try {
        return await renderTemplateModule(fastnode);
      } catch (error) {
        if (!fastnode.options.dev) {
          throw error;
        }
        // Only the page fails in development, other routes keep working
        const message = error instanceof Error ? error.message : String(error);
        return /* js */ `export const rendererTemplate = () => { throw new Error(${JSON.stringify(message)}); };`;
      }
    },
    // Rebuilt by the bundler when the template changes (the Vite dev server transforms it again)
    watchFiles: () => {
      const template = fastnode.options.renderer?.template;
      return fastnode.options.dev &&
        fastnode.options.builder !== "vite" &&
        typeof template === "string"
        ? [template]
        : [];
    },
  };
}

async function renderTemplateModule(fastnode: FastNode): Promise<string> {
  let html = await readPageHTML(fastnode);
  if (html === undefined) {
    return /* js */ `
import { HTTPResponse } from "h3";
export const rendererTemplate = () => new HTTPResponse("<!-- renderer.template is not set -->", { headers: { "content-type": "text/html; charset=utf-8" } });
`;
  }

  // Services are fetchable when built by the builder integration (e.g. `@khulnasoft/fastnode/vite`)
  const hasServices = !!fastnode._serviceLoader;
  if (
    hasServices &&
    fastnode.options.services.ssr &&
    fastnode.options.renderer?.static !== true &&
    html.includes(SSR_OUTLET)
  ) {
    html = html.replace(SSR_OUTLET, `{{{ fetchService("ssr", $REQUEST) }}}`);
  }

  const isStatic = fastnode.options.renderer?.static ?? !hasTemplateSyntax(html);
  if (isStatic) {
    return /* js */ `
import { HTTPResponse } from "h3";
export const rendererTemplate = () => new HTTPResponse(${JSON.stringify(html)}, { headers: { "content-type": "text/html; charset=utf-8" } });
`;
  }

  const contextKeys = [...RENDER_CONTEXT_KEYS];
  try {
    compileTemplate(html, { contextKeys });
  } catch (error) {
    const file = fastnode.options.renderer?.template;
    throw new Error(
      `Invalid renderer template${file ? ` (\`${prettyPath(file, false)}\`)` : ""}: ${(error as Error).message}`,
      { cause: error }
    );
  }
  const template = compileTemplateToString(html, { contextKeys });
  const contextImports = [
    ...(hasServices ? [{ from: "@khulnasoft/fastnode/services", name: "fetchService" }] : []),
    ...(fastnode._pageTemplate?.context || []),
  ];
  return /* js */ `
import { HTTPError } from "h3";
import { renderToResponse } from "#fastnode/runtime/rendu";
import { fetch as _fetch, serverFetch as _serverFetch } from "@khulnasoft/fastnode/app";
import { extendFetchContext } from "#fastnode/runtime/sub-request";
${contextImports.map((i) => `import { ${i.name} } from ${JSON.stringify(i.from)};`).join("\n")}
const fetch = (resource, init, context) => _fetch(resource, init, extendFetchContext(context, { rendererTemplate: true }));
const serverFetch = (resource, init, context) => _serverFetch(resource, init, extendFetchContext(context, { rendererTemplate: true }));
const context = { fetch, serverFetch${contextImports.map((i) => `, ${i.name}`).join("")} };
const template = ${template};
export const rendererTemplate = (request) => {
  if (request.context?.rendererTemplate) {
    throw new HTTPError({ status: 404 });
  }
  return renderToResponse(template, { request, context });
};
`;
}

async function readPageHTML(fastnode: FastNode): Promise<string | undefined> {
  if (fastnode._pageTemplate?.html) {
    return fastnode._pageTemplate.html();
  }
  const template = fastnode.options.renderer?.template;
  if (typeof template === "string") {
    return readFile(template, "utf8");
  }
}
