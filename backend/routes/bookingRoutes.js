const express = require("express");
const router = express.Router();
const {
  getBookings,
  createBooking,
  getBookingById,
  cancelBooking,
  approveBooking,
  rejectBooking,
  payBooking,
  pickupBooking,
  returnBooking,
} = require("../controllers/bookingController");
const { protect, authorize } = require("../middleware/auth");

// Semua endpoint booking memerlukan autentikasi JWT
router.use(protect);

// Daftar booking & buat booking baru
router.get("/", getBookings);
router.post("/", authorize("customer"), createBooking);

// Detail booking beserta timeline
router.get("/:id", getBookingById);

// Aksi siklus status booking sesuai role di Swagger
router.patch("/:id/cancel", authorize("customer", "admin"), cancelBooking);
router.patch("/:id/approve", authorize("admin"), approveBooking);
router.patch("/:id/reject", authorize("admin"), rejectBooking);
router.patch("/:id/pay", authorize("admin"), payBooking);
router.patch("/:id/pickup", authorize("staff"), pickupBooking);
router.post("/:id/return", authorize("staff"), returnBooking);

module.exports = router;
