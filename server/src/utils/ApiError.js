// An Error that also carries an HTTP status code.
// Services throw it (e.g. throw ApiError.notFound('Project not found')) and the
// central errorHandler turns it into the JSON response. This keeps HTTP details out
// of the business logic: a service only says *what* went wrong.
class ApiError extends Error {
  /**
   * @param {number} statusCode HTTP status, e.g. 404
   * @param {string} message    Human-readable message sent to the client
   * @param {Array<{field: string, message: string}>} [errors] Field-level details (validation)
   */
  constructor(statusCode, message, errors) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    if (errors) this.errors = errors;
  }

  static badRequest(message = 'Bad request', errors) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'You do not have permission to do this') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Conflict') {
    return new ApiError(409, message);
  }
}

module.exports = ApiError;
