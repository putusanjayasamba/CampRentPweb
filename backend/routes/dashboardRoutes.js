const express = require("express");
const router = express.Router();
const { getDashboardSummary } = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/auth");

// Semua endpoint dashboard khusus untuk Admin
router.use(protect, authorize("admin"));

router.get("/summary", getDashboardSummary);

module.exports = router;
