const notFound = (req, _res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.status = 404;
  next(err);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || "Server error";
  let errors;

  if (err.name === "ValidationError" && err.errors) {
    status = 400;
    errors = Object.values(err.errors).map((e) => e.message);
    message = errors[0];
  } else if (err.name === "CastError") {
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    status = 409;
    if (keys.includes("email")) message = "An account with this email already exists.";
    else if (keys.includes("patient")) message = "You already have an appointment with this doctor at that date and time.";
    else if (keys.includes("appointmentDate")) message = "This time slot is already booked (approved) for that doctor.";
    else message = "This record already exists.";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body.";
  }

  if (status >= 500) {
    console.error(err);
    message = "Something went wrong on the server. Please try again."; // never leak internals
    errors = undefined;
  }

  res.status(status).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
    ...(err.details ? { details: err.details } : {}),
  });
};

module.exports = { notFound, errorHandler };
