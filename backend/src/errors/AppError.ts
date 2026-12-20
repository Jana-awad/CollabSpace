
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    // Ensures `instanceof AppError` works reliably when extending Error in TypeScript/ESM.
    Object.setPrototypeOf(this, new.target.prototype);
    // Trims the constructor frame from the stack trace so logs point to the caller.
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message: string, code = "BAD_REQUEST", details?: unknown) {
    return new AppError(400, code, message, details);
  }

  static unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
    return new AppError(401, code, message);
  }

  static forbidden(message = "You do not have permission", code = "FORBIDDEN") {
    return new AppError(403, code, message);
  }

  static notFound(resource: string, code = "NOT_FOUND") {
    return new AppError(404, code, `${resource} not found`);
  }

  static conflict(message: string, code = "CONFLICT") {
    return new AppError(409, code, message);
  }
}