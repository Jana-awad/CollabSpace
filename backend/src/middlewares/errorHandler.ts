
import type { NextFunction, Request, Response } from "express";
import pg from "pg";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError.js";

// Map CollabSpace PostgreSQL constraint names to user-safe messages.
const constraintMessages: Record<string, string> = {
  users_account_email_key: "Email is already registered",
  auth_tokens_token_hash_key: "Token already exists",
};

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  });
}

// 404 handler for routes that do not match; mount after all routes and before errorHandler.
export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(
    new AppError(
      404,
      "NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} not found`,
    ),
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  // Domain/HTTP errors thrown intentionally by services or middleware
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  // Request validation failures from Zod
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    return sendError(res, 400, "VALIDATION_ERROR", "Invalid request data", details);
  }

  // PostgreSQL errors mapped by SQLSTATE code
  if (err instanceof pg.DatabaseError) {
    const friendly = err.constraint ? constraintMessages[err.constraint] : undefined;
    switch (err.code) {
      case "23505":
        return sendError(res, 409, "DUPLICATE_RESOURCE", friendly ?? "Resource already exists");
      case "23503":
        return sendError(
          res,
          409,
          "FOREIGN_KEY_VIOLATION",
          friendly ?? "Referenced resource does not exist or is still in use",
        );
      case "23514":
        return sendError(res, 400, "CONSTRAINT_VIOLATION", friendly ?? "Invalid field value");
      case "22P02":
      case "22007":
      case "22008":
        return sendError(res, 400, "INVALID_VALUE", "One of the values has an invalid format");
    }
  }

  // Malformed JSON bodies from express.json()
  if (err instanceof SyntaxError && "type" in err && err.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_JSON", "Request body contains invalid JSON");
  }

  // Unexpected errors: log internally, return generic 500
  console.error("Unhandled error:", err);
  return sendError(res, 500, "INTERNAL_SERVER_ERROR", "Something went wrong");
}