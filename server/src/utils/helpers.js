const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Query-string values can be arrays/objects (?search[a]=b). Only accept real strings.
const str = (v) => (typeof v === "string" ? v.trim() : "");

module.exports = { asyncHandler, HttpError, escapeRegex, str };
