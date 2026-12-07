const mongoose = require("mongoose");

// Schema Inspection berdasarkan spesifikasi Swagger (Inspection, ReturnRequest)
const inspectionSchema = new mongoose.Schema(
  {
    booking_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true, // Satu transaksi booking memiliki satu hasil inspeksi pengembalian
    },
    inspected_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    condition: {
      type: String,
      required: true,
      enum: ["Baik", "Rusak Ringan", "Rusak Berat", "Hilang"],
    },
    lateHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    fine: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    checklist: {
      accessoriesComplete: { type: Boolean, default: true },
      noTears: { type: Boolean, default: true },
      cleanAndDry: { type: Boolean, default: true },
    },
    inspectedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Inspection", inspectionSchema);
