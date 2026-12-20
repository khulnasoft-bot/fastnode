## Server Entry

```tsx [server.tsx]
export default () => (
  <html>
    <h1>FastNode + mono-jsx works!</h1>
  </html>
);
```

FastNode auto-detects `server.tsx` and uses mono-jsx to transform JSX into HTML. Export a function that returns JSX, and FastNode sends the rendered HTML as the response.
