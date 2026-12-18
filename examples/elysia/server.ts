import { Elysia } from "elysia";

const app = new Elysia();

app.get("/", () => "Hello, Elysia with FastNode!");

export default app.compile();
