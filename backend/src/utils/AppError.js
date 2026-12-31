// An error we create on purpose, with an HTTP status code and a safe message
// for the client. Example: throw new AppError("Property not found", 404);
class AppError extends Error {
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details; // optional extra info, e.g. which form fields are invalid
    this.isOperational = true; // expected error, safe to show its message
  }
}

export default AppError;
