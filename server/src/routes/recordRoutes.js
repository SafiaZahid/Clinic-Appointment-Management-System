const router = require("express").Router();
const {
  createRecord,
  updateRecord,
  getMyRecords,
  getPatientRecords,
  getRecord,
  getPrescription,
} = require("../controllers/recordController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);

router.post("/", authorize("doctor"), createRecord);
router.get("/my", authorize("patient"), getMyRecords);
router.get("/patient/:patientId", authorize("doctor"), getPatientRecords);
router.get("/:id/prescription", authorize("patient", "doctor"), getPrescription);
router.get("/:id", authorize("patient", "doctor"), getRecord);
router.patch("/:id", authorize("doctor"), updateRecord);

module.exports = router;
