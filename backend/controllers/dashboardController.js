const Booking = require("../models/Booking");
const Equipment = require("../models/Equipment");
const Inspection = require("../models/Inspection");

// Helper format tanggal lokal YYYY-MM-DD untuk pengelompokan grafik 7 hari terakhir
const toDateKey = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// @desc    Ringkasan statistik dashboard admin
// @route   GET /api/v1/dashboard/summary
const getDashboardSummary = async (req, res) => {
  try {
    const [allBookings, equipments, inspections] = await Promise.all([
      Booking.find({}).populate("user_id", "name email").sort({ createdAt: -1 }),
      Equipment.find({}).select("stock"),
      Inspection.find({}).select("fine inspectedAt"),
    ]);

    const totalBookings = allBookings.length;
    const totalStock = equipments.reduce((sum, eq) => sum + (Number(eq.stock) || 0), 0);

    // Hitung jumlah unit alat yang sedang dipinjam (status Picked Up)
    const activeLoanCount = allBookings
      .filter((b) => b.status === "Picked Up")
      .reduce(
        (sum, b) => sum + (b.items || []).reduce((itemSum, it) => itemSum + (it.qty || 0), 0),
        0
      );

    // Siapkan rentang 7 hari terakhir (6 hari lalu hingga hari ini)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayKeys = [];
    const revenueMap = {};

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDateKey(d);
      dayKeys.push(key);
      revenueMap[key] = 0;
    }

    // Pendapatan dihitung dari booking non-Cancelled yang sudah Lunas atau Completed
    let totalRevenue = 0;
    const itemCountMap = {};

    for (const b of allBookings) {
      if (b.status !== "Cancelled") {
        for (const item of b.items || []) {
          itemCountMap[item.name] = (itemCountMap[item.name] || 0) + (item.qty || 1);
        }
      }

      const isCountedRevenue =
        b.status !== "Cancelled" &&
        (b.paymentStatus === "Lunas" || b.status === "Completed");

      if (isCountedRevenue) {
        const amount = Number(b.totalPrice) || 0;
        totalRevenue += amount;

        const key = toDateKey(b.createdAt || new Date());
        if (key in revenueMap) {
          revenueMap[key] += amount;
        }
      }
    }

    // Tambahkan pendapatan dari denda inspeksi
    for (const insp of inspections) {
      const fineAmount = Number(insp.fine) || 0;
      if (fineAmount > 0) {
        totalRevenue += fineAmount;
        const key = toDateKey(insp.inspectedAt || new Date());
        if (key in revenueMap) {
          revenueMap[key] += fineAmount;
        }
      }
    }

    const revenueLast7Days = dayKeys.map((date) => ({
      date,
      revenue: revenueMap[date],
    }));

    const pendingBookings = allBookings
      .filter((b) => b.status === "Pending")
      .slice(0, 5);

    const recentBookings = allBookings.slice(0, 5);

    const popularItems = Object.entries(itemCountMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({ name, count }));

    return res.status(200).json({
      totalBookings,
      totalStock,
      totalRevenue,
      activeLoanCount,
      revenueLast7Days,
      pendingBookings,
      recentBookings,
      popularItems,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mengambil ringkasan dashboard" });
  }
};

module.exports = {
  getDashboardSummary,
};
