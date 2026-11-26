const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { asyncHandler, HttpError } = require("../utils/helpers");

/** Verifies the JWT, loads the user and blocks deactivated accounts. */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    throw new HttpError(401, "Not authenticated. Please log in.");
  }
  const token = header.split(" ")[1];

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new HttpError(401, err.name === "TokenExpiredError" ? "Session expired. Please log in again." : "Invalid token.");
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new HttpError(401, "The account for this token no longer exists.");
  if (!user.isActive) throw new HttpError(403, "Your account has been deactivated. Contact the clinic admin.");

  req.user = user;
  next();
});

/** Role-based authorization. Usage: authorize("admin") or authorize("doctor", "admin"). */
const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, "Not authenticated. Please log in."));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, `Access denied. This action requires role: ${roles.join(" or ")}.`));
    }
    next();
  };

module.exports = { protect, authorize };
