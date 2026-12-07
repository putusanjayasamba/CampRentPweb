const Inspection = require("../models/Inspection");

// @desc    Riwayat inspeksi pengembalian (Khusus Staff / Admin)
// @route   GET /api/v1/inspections
const getInspections = async (req, res) => {
  try {
    const { condition } = req.query;

    const filter = {};
    if (condition && condition !== "semua" && condition !== "Semua") {
      const validConditions = ["Baik", "Rusak Ringan", "Rusak Berat", "Hilang"];
      if (!validConditions.includes(condition)) {
        return res.status(400).json({ message: "Filter kondisi inspeksi tidak valid" });
      }
      filter.condition = condition;
    }

    const inspections = await Inspection.find(filter)
      .populate({
        path: "booking_id",
        select: "code items totalPrice startDate endDate user_id",
        populate: {
          path: "user_id",
          select: "name email",
        },
      })
      .populate("inspected_by", "name email")
      .sort({ inspectedAt: -1 });

    return res.status(200).json(inspections);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mengambil riwayat inspeksi" });
  }
};

module.exports = {
  getInspections,
};
