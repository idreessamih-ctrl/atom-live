import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { errorHandler } from "./middleware/errorHandler";
import routes from "./routes/index";
import dotenv from "dotenv";

dotenv.config();

const app = new Hono();

app.use("*", cors());
app.use("*", logger());
app.onError(errorHandler);

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.route("/api/v1", routes);

const port = parseInt(process.env.PORT || "3000", 10);

console.log(`Server is running on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});

export default app;