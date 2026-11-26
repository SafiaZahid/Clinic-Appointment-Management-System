const router = require("express").Router();
const { getMyNotifications, markAllRead, markRead } = require("../controllers/notificationController");
const { protect } = require("../middleware/auth");

router.use(protect);

router.get("/", getMyNotifications);
router.patch("/read-all", markAllRead); // before "/:id/read"
router.patch("/:id/read", markRead);

module.exports = router;
