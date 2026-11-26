const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { ageFromDob } = require("../utils/dateTime");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: { values: ["admin", "doctor", "patient"], message: "Invalid role" },
      default: "patient",
    },
    specialization: { type: String, trim: true }, // doctors only
    experience: { type: Number, min: [0, "Experience cannot be negative"] }, // doctors only (years)
    isActive: { type: Boolean, default: true },
    profileImage: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true },

    // Patient health profile
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ["male", "female", "other"] },
    bloodGroup: { type: String, enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] },
    allergies: { type: [String], default: undefined },
    chronicConditions: { type: [String], default: undefined },
    emergencyContact: { type: { name: String, phone: String }, default: undefined, _id: false },

    // Doctor public profile
    bio: { type: String, trim: true, maxlength: 1000 },
    qualifications: { type: [String], default: undefined },
    languages: { type: [String], default: undefined },
    consultationFee: { type: Number, min: 0 },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    if (ret.dateOfBirth) ret.age = ageFromDob(ret.dateOfBirth);
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
