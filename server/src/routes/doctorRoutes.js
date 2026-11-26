const router = require("express").Router();
const {
  listDoctors,
  getDoctor,
  getMyAvailability,
  setMyAvailability,
  getAvailableSlots,
  addMyLeave,
  getMyLeaves,
  deleteMyLeave,
} = require("../controllers/doctorController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);

router.get("/", listDoctors);
// "/me/availability" must be declared before "/:id"
router.get("/me/availability", authorize("doctor"), getMyAvailability);
router.put("/me/availability", authorize("doctor"), setMyAvailability);
router.post("/me/leaves", authorize("doctor"), addMyLeave);
router.get("/me/leaves", authorize("doctor"), getMyLeaves);
router.delete("/me/leaves/:leaveId", authorize("doctor"), deleteMyLeave);
router.get("/:id/slots", getAvailableSlots);
router.get("/:id", getDoctor);

module.exports = router;
