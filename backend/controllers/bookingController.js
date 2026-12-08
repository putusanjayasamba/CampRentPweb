const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Equipment = require("../models/Equipment");
const Inspection = require("../models/Inspection");

// Persentase denda kerusakan berdasarkan kondisi fisik alat (sesuai Swagger)
const DAMAGE_RATE_MAP = {
  Baik: 0,
  "Rusak Ringan": 0.2,
  "Rusak Berat": 0.5,
  Hilang: 1,
};

const VALID_PAYMENT_METHODS = ["Cash", "Transfer Bank", "QRIS"];

// Helper menyematkan informasi denda & inspeksi ke dokumen booking tanpa mengubah skema asli
const enrichBookingsWithInspection = async (bookingsInput) => {
  const isArray = Array.isArray(bookingsInput);
  const list = isArray ? bookingsInput : [bookingsInput];
  if (list.length === 0) return isArray ? [] : null;

  const ids = list.map((b) => b._id);
  const inspections = await Inspection.find({ booking_id: { $in: ids } }).select(
    "booking_id condition lateHours fine notes inspectedAt"
  );

  const inspMap = new Map();
  for (const insp of inspections) {
    inspMap.set(insp.booking_id.toString(), insp);
  }

  const enriched = list.map((b) => {
    const obj = typeof b.toObject === "function" ? b.toObject() : { ...b };
    const insp = inspMap.get(obj._id.toString()) || null;
    const fine = insp ? Number(insp.fine) || 0 : 0;
    const totalPrice = Number(obj.totalPrice) || 0;
    return {
      ...obj,
      paymentMethod: obj.paymentMethod || "Cash",
      fine,
      grandTotal: totalPrice + fine,
      inspection: insp
        ? {
            condition: insp.condition,
            lateHours: insp.lateHours,
            fine,
            notes: insp.notes || "",
            inspectedAt: insp.inspectedAt,
          }
        : null,
    };
  });

  return isArray ? enriched : enriched[0];
};

// Format waktu singkat untuk catatan timeline (mis. "07 Des 2026, 22:15")
const formatTimelineTimestamp = (date = new Date()) => {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
};

// Normalisasi tanggal ke UTC midnight untuk perhitungan selisih hari yang konsisten
const toUtcMidnight = (date) => {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

// Generate kode booking unik berurutan (format: BK-0129, BK-0130, dst.)
const generateBookingCode = async () => {
  const latest = await Booking.findOne({ code: /^BK-\d+$/ })
    .sort({ createdAt: -1 })
    .select("code");

  let nextNum = 100;
  if (latest && latest.code) {
    const parsed = parseInt(latest.code.replace("BK-", ""), 10);
    if (!Number.isNaN(parsed)) {
      nextNum = Math.max(nextNum, parsed + 1);
    }
  }

  // Pastikan tidak bentrok jika ada pembuatan bersamaan
  for (let i = 0; i < 10; i++) {
    const candidate = `BK-${String(nextNum + i).padStart(4, "0")}`;
    const exists = await Booking.exists({ code: candidate });
    if (!exists) return candidate;
  }

  return `BK-${Date.now().toString().slice(-4)}`;
};

// Helper cari booking berdasarkan ObjectId MongoDB atau kode booking
const findBookingByParam = async (idOrCode) => {
  const query = mongoose.Types.ObjectId.isValid(idOrCode)
    ? Booking.findById(idOrCode)
    : Booking.findOne({ code: idOrCode });

  return await query
    .populate("user_id", "name email")
    .populate("items.equipment_id", "totalValue");
};

// Helper memperbarui atau menambahkan entri timeline berdasarkan judul langkah
const updateTimelineStep = (timeline, title, detail, done = true) => {
  const now = new Date();
  const idx = timeline.findIndex((t) => t.title === title);
  if (idx !== -1) {
    timeline[idx].detail = detail;
    timeline[idx].done = done;
    timeline[idx].at = now;
  } else {
    timeline.push({ title, detail, done, at: now });
  }
};

// @desc    Daftar booking (Customer: miliknya, Admin/Staff: seluruh booking)
// @route   GET /api/v1/bookings
const getBookings = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const filter = {};

    // Customer hanya dapat melihat daftar booking miliknya sendiri
    if (req.user.role === "customer") {
      filter.user_id = req.user._id;
    }

    if (status && status !== "Semua") {
      const validStatuses = ["Pending", "Approved", "Picked Up", "Completed", "Cancelled"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Status booking tidak valid" });
      }
      filter.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await Booking.countDocuments(filter);
    const rawData = await Booking.find(filter)
      .populate("user_id", "name email")
      .populate("items.equipment_id", "totalValue")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const data = await enrichBookingsWithInspection(rawData);

    return res.status(200).json({
      data,
      page: pageNum,
      limit: limitNum,
      total,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mengambil daftar booking" });
  }
};

// @desc    Buat booking baru berstatus Pending (Khusus Customer)
// @route   POST /api/v1/bookings
const createBooking = async (req, res) => {
  try {
    const { items, startDate, endDate, location, paymentMethod } = req.body;

    const chosenPaymentMethod = paymentMethod || "Cash";
    if (!VALID_PAYMENT_METHODS.includes(chosenPaymentMethod)) {
      return res.status(400).json({
        message: "Metode pembayaran harus Cash, Transfer Bank, atau QRIS",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Minimal 1 alat harus dipilih untuk booking" });
    }

    if (!startDate || !endDate) {
      return res.status(400).json({ message: "Tanggal ambil dan tanggal kembali wajib diisi" });
    }

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
      return res.status(400).json({ message: "Format tanggal sewa tidak valid" });
    }

    const startUtc = toUtcMidnight(parsedStart);
    const endUtc = toUtcMidnight(parsedEnd);

    if (endUtc < startUtc) {
      return res.status(400).json({
        message: "Tanggal kembali tidak boleh lebih awal dari tanggal ambil",
      });
    }

    // Hitung jumlah hari sewa (inklusif)
    const diffDays = Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
    const rentalDays = Math.max(1, diffDays);

    // Cari booking aktif yang tanggalnya bertabrakan untuk cek ketersediaan stok real-time
    const overlappingBookings = await Booking.find({
      status: { $in: ["Pending", "Approved", "Picked Up"] },
      startDate: { $lte: endUtc },
      endDate: { $gte: startUtc },
    }).select("items");

    const reservedQtyMap = {};
    for (const b of overlappingBookings) {
      for (const item of b.items) {
        const eqId = item.equipment_id.toString();
        reservedQtyMap[eqId] = (reservedQtyMap[eqId] || 0) + item.qty;
      }
    }

    const normalizedItems = [];
    let totalPrice = 0;

    // Validasi setiap item alat terhadap database Equipment dan stok tersedia
    for (const reqItem of items) {
      const { equipment_id, qty } = reqItem;
      const quantity = parseInt(qty, 10);

      if (!equipment_id || !mongoose.Types.ObjectId.isValid(equipment_id)) {
        return res.status(400).json({ message: "ID alat tidak valid" });
      }
      if (!quantity || quantity < 1) {
        return res.status(400).json({ message: "Jumlah alat (qty) minimal 1" });
      }

      const equipment = await Equipment.findById(equipment_id);
      if (!equipment) {
        return res.status(404).json({ message: "Alat tidak ditemukan" });
      }

      const alreadyReserved = reservedQtyMap[equipment._id.toString()] || 0;
      const availableStock = Math.max(0, equipment.stock - alreadyReserved);

      if (quantity > availableStock) {
        return res.status(409).json({
          message: `Stok '${equipment.name}' tidak mencukupi pada tanggal tersebut (tersisa ${availableStock})`,
        });
      }

      // Akumulasi reservasi jika item sama dikirim lebih dari sekali
      reservedQtyMap[equipment._id.toString()] = alreadyReserved + quantity;

      normalizedItems.push({
        equipment_id: equipment._id,
        name: equipment.name,
        qty: quantity,
        pricePerDay: equipment.pricePerDay,
      });

      totalPrice += equipment.pricePerDay * quantity * rentalDays;
    }

    const code = await generateBookingCode();
    const now = new Date();
    const ts = formatTimelineTimestamp(now);

    const booking = await Booking.create({
      code,
      user_id: req.user._id,
      items: normalizedItems,
      startDate: startUtc,
      endDate: endUtc,
      location: (location && location.trim()) || "Kantor CampRent, Denpasar",
      totalPrice,
      paymentStatus: "Belum bayar",
      paymentMethod: chosenPaymentMethod,
      status: "Pending",
      timeline: [
        {
          title: "Booking dibuat",
          detail: `${ts} · Menunggu konfirmasi admin`,
          done: true,
          at: now,
        },
        {
          title: "Disetujui admin",
          detail: "Menunggu",
          done: false,
        },
        {
          title: "Alat diambil",
          detail: "Menunggu",
          done: false,
        },
        {
          title: "Alat dikembalikan",
          detail: "Menunggu",
          done: false,
        },
      ],
    });

    return res.status(201).json(booking);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal membuat booking" });
  }
};

// @desc    Detail booking beserta timeline status
// @route   GET /api/v1/bookings/:id
const getBookingById = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    // Customer hanya boleh melihat detail booking miliknya sendiri
    const ownerId = booking.user_id?._id
      ? booking.user_id._id.toString()
      : booking.user_id.toString();

    if (req.user.role === "customer" && ownerId !== req.user._id.toString()) {
      return res.status(403).json({ message: "Akses ditolak: booking milik pengguna lain" });
    }

    const enriched = await enrichBookingsWithInspection(booking);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mengambil detail booking" });
  }
};

// @desc    Batalkan booking yang masih Pending (Customer / Admin)
// @route   PATCH /api/v1/bookings/:id/cancel
const cancelBooking = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    const ownerId = booking.user_id?._id
      ? booking.user_id._id.toString()
      : booking.user_id.toString();

    if (req.user.role === "customer" && ownerId !== req.user._id.toString()) {
      return res.status(403).json({ message: "Akses ditolak: bukan pemilik booking" });
    }

    if (booking.status !== "Pending") {
      return res.status(409).json({
        message: `Booking berstatus '${booking.status}' tidak dapat dibatalkan secara langsung`,
      });
    }

    const ts = formatTimelineTimestamp(new Date());
    const actor = req.user.role === "admin" ? "admin" : "customer";

    booking.status = "Cancelled";
    updateTimelineStep(
      booking.timeline,
      "Booking dibatalkan",
      `${ts} · Dibatalkan oleh ${actor}`,
      true
    );

    const updated = await booking.save();
    const enriched = await enrichBookingsWithInspection(updated);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal membatalkan booking" });
  }
};

// @desc    Setujui booking (Khusus Admin)
// @route   PATCH /api/v1/bookings/:id/approve
const approveBooking = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    if (booking.status !== "Pending") {
      return res.status(409).json({
        message: `Hanya booking berstatus Pending yang dapat disetujui (status saat ini: ${booking.status})`,
      });
    }

    const ts = formatTimelineTimestamp(new Date());
    booking.status = "Approved";
    updateTimelineStep(
      booking.timeline,
      "Disetujui admin",
      `${ts} · Siap diambil di basecamp`,
      true
    );

    const updated = await booking.save();
    const enriched = await enrichBookingsWithInspection(updated);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal menyetujui booking" });
  }
};

// @desc    Tolak booking, status menjadi Cancelled (Khusus Admin)
// @route   PATCH /api/v1/bookings/:id/reject
const rejectBooking = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    if (booking.status !== "Pending") {
      return res.status(409).json({
        message: `Hanya booking berstatus Pending yang dapat ditolak (status saat ini: ${booking.status})`,
      });
    }

    const ts = formatTimelineTimestamp(new Date());
    booking.status = "Cancelled";
    updateTimelineStep(
      booking.timeline,
      "Booking ditolak admin",
      `${ts} · Ditolak oleh admin`,
      true
    );

    const updated = await booking.save();
    const enriched = await enrichBookingsWithInspection(updated);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal menolak booking" });
  }
};

// @desc    Tandai booking sebagai Lunas (Khusus Admin)
// @route   PATCH /api/v1/bookings/:id/pay
const payBooking = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    if (booking.status === "Cancelled") {
      return res.status(409).json({
        message: "Booking yang sudah dibatalkan tidak dapat ditandai lunas",
      });
    }

    const { paymentMethod } = req.body || {};
    if (paymentMethod !== undefined) {
      if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
        return res.status(400).json({
          message: "Metode pembayaran harus Cash, Transfer Bank, atau QRIS",
        });
      }
      booking.paymentMethod = paymentMethod;
    }

    booking.paymentStatus = "Lunas";
    booking.paidAt = new Date();
    const updated = await booking.save();
    const enriched = await enrichBookingsWithInspection(updated);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal memperbarui status pembayaran" });
  }
};

// @desc    Catat pengambilan alat, status menjadi Picked Up (Khusus Staff)
// @route   PATCH /api/v1/bookings/:id/pickup
const pickupBooking = async (req, res) => {
  try {
    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    if (booking.status !== "Approved") {
      return res.status(409).json({
        message: `Alat hanya dapat diambil jika status booking Approved (status saat ini: ${booking.status})`,
      });
    }

    const ts = formatTimelineTimestamp(new Date());
    booking.status = "Picked Up";
    updateTimelineStep(
      booking.timeline,
      "Alat diambil",
      `${ts} · Fisik unit lengkap & diserahkan oleh staff`,
      true
    );

    const updated = await booking.save();
    const enriched = await enrichBookingsWithInspection(updated);
    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mencatat pengambilan alat" });
  }
};

// @desc    Proses pengembalian + inspeksi fisik, hitung denda otomatis, status Completed (Khusus Staff)
// @route   POST /api/v1/bookings/:id/return
const returnBooking = async (req, res) => {
  try {
    const { condition, lateHours = 0, fine, notes = "", checklist } = req.body;

    if (!condition || !(condition in DAMAGE_RATE_MAP)) {
      return res.status(400).json({
        message: "Kondisi wajib dipilih (Baik, Rusak Ringan, Rusak Berat, atau Hilang)",
      });
    }

    const parsedLateHours = Number(lateHours);
    if (Number.isNaN(parsedLateHours) || parsedLateHours < 0) {
      return res.status(400).json({ message: "Jam keterlambatan tidak boleh bernilai negatif" });
    }

    const booking = await findBookingByParam(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking tidak ditemukan" });
    }

    if (booking.status !== "Picked Up") {
      return res.status(409).json({
        message: `Pengembalian hanya dapat diproses untuk booking berstatus Picked Up (status saat ini: ${booking.status})`,
      });
    }

    const existingInspection = await Inspection.findOne({ booking_id: booking._id });
    if (existingInspection) {
      return res.status(409).json({ message: "Inspeksi untuk booking ini sudah pernah dicatat" });
    }

    // Hitung total nilai alat (estimasiNilai) untuk dasar denda kerusakan/hilang
    let totalEquipmentValue = 0;
    for (const item of booking.items) {
      const unitValue =
        item.equipment_id && typeof item.equipment_id === "object" && item.equipment_id.totalValue
          ? Number(item.equipment_id.totalValue)
          : 0;
      totalEquipmentValue += unitValue * item.qty;
    }

    // Denda otomatis = persentase nilai alat + 10% total sewa per jam keterlambatan
    const damageFine = Math.round(totalEquipmentValue * DAMAGE_RATE_MAP[condition]);
    const lateFine =
      parsedLateHours > 0 ? Math.round(booking.totalPrice * 0.1 * parsedLateHours) : 0;
    const autoFine = damageFine + lateFine;

    let finalFine = autoFine;
    if (fine !== undefined && fine !== null && fine !== "") {
      const parsedFine = Number(fine);
      if (Number.isNaN(parsedFine) || parsedFine < 0) {
        return res.status(400).json({ message: "Nominal denda final tidak valid" });
      }
      finalFine = Math.round(parsedFine);
    }

    const now = new Date();
    const ts = formatTimelineTimestamp(now);

    const inspection = await Inspection.create({
      booking_id: booking._id,
      inspected_by: req.user._id,
      condition,
      lateHours: parsedLateHours,
      fine: finalFine,
      notes: typeof notes === "string" ? notes.trim() : "",
      checklist: {
        accessoriesComplete: checklist?.accessoriesComplete ?? true,
        noTears: checklist?.noTears ?? true,
        cleanAndDry: checklist?.cleanAndDry ?? true,
      },
      inspectedAt: now,
    });

    booking.status = "Completed";
    const fineDetail =
      finalFine > 0 ? `Denda Rp ${finalFine.toLocaleString("id-ID")}` : "Tanpa denda";
    updateTimelineStep(
      booking.timeline,
      "Alat dikembalikan",
      `${ts} · Kondisi ${condition} · ${fineDetail}`,
      true
    );
    await booking.save();

    return res.status(201).json(inspection);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal memproses pengembalian alat" });
  }
};

module.exports = {
  getBookings,
  createBooking,
  getBookingById,
  cancelBooking,
  approveBooking,
  rejectBooking,
  payBooking,
  pickupBooking,
  returnBooking,
};
