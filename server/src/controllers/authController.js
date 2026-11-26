const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { asyncHandler, HttpError } = require("../utils/helpers");
const { parseProfileUpdate } = require("../utils/profileValidation");

// POST /api/auth/register  (public) - always creates a patient
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, profileImage } = req.body;
  if ([name, email, password].some((v) => typeof v !== "string" || !v.trim())) {
    throw new HttpError(400, "Name, email and password are required.");
  }
  if (String(password).length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters.");
  }

  const exists = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (exists) throw new HttpError(409, "An account with this email already exists.");

  // role is forced to "patient" - clients can never self-register as doctor/admin
  const user = await User.create({ name, email, password, role: "patient",
    profileImage: typeof profileImage === "string" ? profileImage : undefined,
  });

  res.status(201).json({
    success: true,
    message: "Registration successful.",
    token: generateToken(user._id, user.role),
    user,
  });
});

// POST /api/auth/login  (public)
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    throw new HttpError(400, "Email and password are required.");
  }

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");
  if (!user || !(await user.matchPassword(password))) {
    throw new HttpError(401, "Invalid email or password.");
  }
  if (!user.isActive) {
    throw new HttpError(403, "Your account has been deactivated. Contact the clinic admin.");
  }

  res.json({
    success: true,
    message: "Login successful.",
    token: generateToken(user._id, user.role),
    user, // toJSON strips the password
  });
});

// GET /api/auth/me  (authenticated) - current profile
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

// PATCH /api/auth/me  (any role) - edit your own profile.
// patient: name, phone, profileImage, dateOfBirth, gender, bloodGroup, allergies, chronicConditions, emergencyContact
// doctor:  name, phone, profileImage, bio, qualifications, languages, consultationFee
// (role, email, specialization and experience can not be changed here)
exports.updateMe = asyncHandler(async (req, res) => {
  const updates = parseProfileUpdate(req.user.role, req.body);
  if (!Object.keys(updates).length) throw new HttpError(400, "Nothing to update.");
  for (const [key, value] of Object.entries(updates)) req.user[key] = value;
  await req.user.save();
  res.json({ success: true, message: "Profile updated.", user: req.user });
});
