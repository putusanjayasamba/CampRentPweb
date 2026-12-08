const mongoose = require("mongoose");

// Sub-schema item alat yang disewa dalam satu transaksi booking
const bookingItemSchema = new mongoose.Schema(
  {
    equipment_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
    },
    pricePerDay: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// Sub-schema timeline pelacakan status booking secara berurutan
const bookingTimelineSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    detail: {
      type: String,
      required: true,
      trim: true,
    },
    done: {
      type: Boolean,
      default: false,
    },
    at: {
      type: Date,
    },
  },
  { _id: false }
);

// Schema Booking berdasarkan spesifikasi Swagger (Booking, BookingStatus, BookingCreateRequest)
const bookingSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: {
      type: [bookingItemSchema],
      required: true,
      validate: {
        validator: (val) => Array.isArray(val) && val.length > 0,
        message: "Minimal 1 alat harus dipilih untuk booking",
      },
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      default: "Kantor CampRent, Denpasar",
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["Belum bayar", "Lunas"],
      default: "Belum bayar",
    },
    paymentMethod: {
      type: String,
      enum: ["Cash", "Transfer Bank", "QRIS"],
      default: "Cash",
    },
    paidAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Picked Up", "Completed", "Cancelled"],
      default: "Pending",
    },
    timeline: {
      type: [bookingTimelineSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Booking", bookingSchema);
