// Wraps an async controller so a rejected promise goes to the error handler.
// Express 5 already does this by itself; the wrapper keeps the intent visible
// and keeps controllers working the same way if they're ever reused elsewhere.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
