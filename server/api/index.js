// Vercel serverless entry: wraps the Express app, connects to MongoDB once per warm instance.
const app = require("../src/app");
const connectDB = require("../src/config/db");
const { seedAdmin, seedSampleData } = require("../src/utils/seed");

let ready = null;

const init = async () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "change_this_to_a_long_random_string" || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or weak. Set a random value of at least 32 characters in the Vercel environment variables.");
  }
  await connectDB();
  await seedAdmin();
  if (String(process.env.SEED_SAMPLE_DATA).toLowerCase() === "true") await seedSampleData();
};

module.exports = async (req, res) => {
  try {
    if (!ready) ready = init();
    await ready;
  } catch (err) {
    ready = null; // retry on the next request
    console.error("Startup failed:", err.message);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.end(JSON.stringify({ success: false, message: `Server could not start: ${err.message}` }));
  }
  return app(req, res);
};
