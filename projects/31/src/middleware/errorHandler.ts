import { Context } from "hono";
import type { StatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export async function errorHandler(err: Error, c: Context): Promise<Response> {
  if (err instanceof AppError) {
    c.status(err.statusCode as StatusCode);
    return c.json({
      error: err.name,
      message: err.message,
      statusCode: err.statusCode,
    });
  }

  console.error("Unhandled error:", err);
  c.status(500 as StatusCode);
  return c.json({
    error: "Internal Server Error",
    message: "An unexpected error occurred",
    statusCode: 500,
  });
}