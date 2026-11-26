const router = require("express").Router();
const {
  getUsers,
  addDoctor,
  deleteUser,
  setUserStatus,
  getAllAppointments,
  getStats,
} = require("../controllers/adminController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect, authorize("admin"));

router.get("/users", getUsers);
router.post("/doctors", addDoctor);
router.delete("/users/:id", deleteUser);
router.patch("/users/:id/status", setUserStatus);
router.get("/appointments", getAllAppointments);
router.get("/stats", getStats);

module.exports = router;
