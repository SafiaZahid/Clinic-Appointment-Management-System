const router = require("express").Router();
const { listDoctors, getDoctor, getAvailableSlots } = require("../controllers/doctorController");

// Read-only doctor browsing for visitors who are not logged in yet (guided booking steps 3-4).
// The authenticated /api/doctors routes stay as they are; these hide email/phone.
router.use((req, _res, next) => {
  req.publicView = true;
  next();
});

router.get("/doctors", listDoctors);
router.get("/doctors/:id/slots", getAvailableSlots);
router.get("/doctors/:id", getDoctor);

module.exports = router;
