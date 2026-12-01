// Throw an HttpError anywhere in a controller to send a clean message to the client.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err, req, res, next) {
  if (!(err instanceof HttpError)) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Something went wrong' });
}

// Lets async controllers pass errors to errorHandler without try/catch.
export const asyncHandler = (fn) => (req, res, next) => fn(req, res, next).catch(next);
