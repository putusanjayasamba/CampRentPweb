const express = require("express");
const router = express.Router();
const { getInspections } = require("../controllers/inspectionController");
const { protect, authorize } = require("../middleware/auth");

// Semua endpoint inspeksi memerlukan token JWT dan hanya dapat diakses Staff atau Admin
router.use(protect, authorize("staff", "admin"));

router.get("/", getInspections);

module.exports = router;
