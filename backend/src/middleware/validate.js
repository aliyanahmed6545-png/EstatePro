import AppError from "../utils/AppError.js";

// Checks request data against a Zod schema before the controller runs.
//   validate(schema)           → checks req.body
//   validate(schema, "query")  → checks req.query (e.g. ?search=ali&page=2)
// - Invalid data → 400 with a list of { field, message }
// - Valid data   → cleaned data is stored for the controller. Fields the schema
//                  doesn't list (e.g. a hacker's "agencyId" or "role") are removed.
const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      return next(new AppError("Validation failed", 400, details));
    }

    if (source === "query") {
      // In Express 5, req.query is read-only, so the cleaned version gets its own name
      req.validatedQuery = result.data;
    } else {
      req.body = result.data;
    }
    next();
  };

export default validate;
