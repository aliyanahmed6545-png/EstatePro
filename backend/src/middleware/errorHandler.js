import { env } from "../config/env.js";

// Turn any error into the same JSON shape:
//   { success: false, message: "...", details?: ..., stack?: ... (development only) }
// Express knows this is an error handler because it has 4 parameters,
// so `next` must stay in the list even though it isn't used.
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : "Something went wrong. Please try again.";
  let details = err.details;

  // Body is not valid JSON (thrown by express.json)
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body is not valid JSON";
  }

  // Body larger than the 1 MB limit
  if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  }

  // Photo upload problems detected by Multer
  if (err.name === "MulterError") {
    statusCode = 400;
    const messages = {
      LIMIT_FILE_SIZE: "Each photo must be 5 MB or smaller",
      LIMIT_FILE_COUNT: "Upload at most 10 photos at a time",
      LIMIT_UNEXPECTED_FILE: 'Photos must be sent in the "images" field (at most 10 at a time)',
    };
    message = messages[err.code] ?? "Photo upload failed";
  }

  // Invalid MongoDB id, e.g. /api/properties/abc
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}`;
  }

  // Mongoose schema validation failed
  if (err.name === "ValidationError" && err.errors) {
    statusCode = 400;
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  }

  // Unique index violated, e.g. email already used in this agency
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {}).filter((f) => f !== "agencyId");
    message = `${fields.join(", ") || "Value"} already exists`;
  }

  // Unexpected errors: log the full error on the server, never send it to the client
  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    // a short machine-readable code for errors the frontend handles specially (e.g. "CLASH")
    ...(err.isOperational && typeof err.code === "string" && { code: err.code }),
    ...(details && { details }),
    ...(!env.isProduction && statusCode >= 500 && { stack: err.stack }),
  });
};

export default errorHandler;
