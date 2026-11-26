const router = require("express").Router();
const {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  getDoctorAppointments,
  getDoctorStats,
  updateAppointmentStatus,
} = require("../controllers/appointmentController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);

// Patient
router.post("/", authorize("patient"), bookAppointment);
router.get("/my", authorize("patient"), getMyAppointments);
router.patch("/:id/cancel", authorize("patient"), cancelAppointment);

// Doctor
router.get("/doctor", authorize("doctor"), getDoctorAppointments);
router.get("/doctor/stats", authorize("doctor"), getDoctorStats);
router.patch("/:id/status", authorize("doctor"), updateAppointmentStatus);

module.exports = router;
