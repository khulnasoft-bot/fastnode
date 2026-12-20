**FastNode** extends your Vite app with a **production-ready server**, designed to run **anywhere**.
Add server routes, deploy across multiple platforms, and enjoy a **zero-config** experience.

- 📖 **Documentation:** [fastnode.khulnasoft.com](https://fastnode.khulnasoft.com)
- 🐙 **GitHub:** [khulnasoft-bot/fastnode](https://github.com/khulnasoft-bot/fastnode)
- 💬 **Community:** [Discord](https://discord.fastnode.khulnasoft.com)

## Features

- 🚀 **Any Vite app, instantly full-stack** — add API routes, server middleware, and SSR to an existing Vite project with a single plugin.
- 🌍 **Deploy anywhere** — Node.js, Bun, Deno, Cloudflare Workers, Vercel, Netlify, AWS Lambda, and 25+ more presets with zero configuration.
- ⚡ **Built on modern primitives** — [H3](https://github.com/h3js/h3) v2 handlers, web-standard `Request`/`Response`, and the Vite Environment API.
- 🧰 **Batteries included** — filesystem routing, runtime config, storage, caching, tasks, prerendering, OpenAPI, and database support.
- 📦 **Tiny output** — no runtime dependencies; your server bundle ships only what you use.

## Quick Start

### Create a new project

```sh
npx @khulnasoft/fastnode@latest create
```

### Add to an existing Vite project

```sh
npm install @khulnasoft/fastnode vite
```

```ts [vite.config.ts]
import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [fastnode()],
});
```

Then add a server route — for example `server/api/hello.ts`:

```ts
import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler(() => ({ hello: "world" }));
```

```sh
npx @khulnasoft/fastnode dev
```

Your route is now live at `/api/hello`. See the [Quick Start guide](https://fastnode.khulnasoft.com/docs/quick-start) for the full walkthrough.

## Deploy

Build for any supported platform with a single command:

```sh
npx @khulnasoft/fastnode build --preset cloudflare_module
npx @khulnasoft/fastnode deploy
```

Supported targets include Node.js, Bun, Deno, Cloudflare Workers, Vercel, Netlify, AWS Lambda, Azure Functions, Firebase, Fly.io–style containers (Render, Koyeb, Railway-style hosts), static hosts, and more — see [Deploy](https://fastnode.khulnasoft.com/deploy) for the full list.

## Documentation

- [Documentation](https://fastnode.khulnasoft.com/docs) — guides, API reference, and configuration
- [Deploy](https://fastnode.khulnasoft.com/deploy) — platform guides and presets
- [Config](https://fastnode.khulnasoft.com/config) — every `fastnode.config` option
- [Blog](https://fastnode.khulnasoft.com/blog) — releases and deep dives

## Contributing

Issues and pull requests are welcome — see the [repository](https://github.com/khulnasoft-bot/fastnode) for details.

## License

[MIT](./LICENSE)
