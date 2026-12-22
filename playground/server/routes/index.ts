export default () => {
  return new Response(
    `<!doctype html>
<html>
  <head><title>FastNode Playground</title></head>
  <body>
    <h1>FastNode Playground</h1>
    <ul>
      <li><a href="/playground/hello">/playground/hello</a> — scanned route (<code>server/routes/hello.get.ts</code>)</li>
      <li><a href="/playground/api/health">/playground/api/health</a> — API route (<code>server/api/health.get.ts</code>)</li>
      <li><a href="/playground/server-entry">/playground/server-entry</a> — custom server entry (<code>server.ts</code>)</li>
      <li><a href="/playground/robots.txt">/playground/robots.txt</a> — static asset (<code>public/robots.txt</code>)</li>
    </ul>
  </body>
</html>`,
    { headers: { "content-type": "text/html" } }
  );
};
