const Notification = require("../models/Notification");

// A notification must never break the action that triggered it, so failures are only logged.

const notify = async (user, data) => {
  try {
    await Notification.create({ user, ...data });
  } catch (err) {
    if (err.code !== 11000) console.warn("Could not create notification:", err.message);
  }
};

/** items: [{ user, type, title, message, appointment?, record? }] */
const notifyMany = async (items) => {
  if (!items.length) return;
  try {
    await Notification.insertMany(items, { ordered: false });
  } catch (err) {
    console.warn("Could not create some notifications:", err.message);
  }
};

module.exports = { notify, notifyMany };
