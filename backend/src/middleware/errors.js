export class HttpError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(req, res, next) {
  next(new HttpError(404, "NOT_FOUND", `Route ${req.method} ${req.originalUrl} not found`));
}

// Express needs all four arguments to treat this as an error handler.
export function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") {
    err = new HttpError(422, "VALIDATION_ERROR", "Request body is not valid JSON.");
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }
  console.error(err);
  return res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong.", details: {} },
  });
}
