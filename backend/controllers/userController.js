const mongoose = require("mongoose");
const User = require("../models/User");

const VALID_ROLES = ["customer", "admin", "staff"];
const VALID_STATUSES = ["Aktif", "Nonaktif"];

// @desc    Daftar seluruh pengguna (Khusus Admin)
// @route   GET /api/v1/users
const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select("-password").sort({ createdAt: -1 });
    return res.status(200).json(users);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal mengambil daftar pengguna" });
  }
};

// @desc    Tambah pengguna baru oleh Admin
// @route   POST /api/v1/users
const createUser = async (req, res) => {
  try {
    const { name, email, password, role, status } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Field 'name', 'email', 'password', dan 'role' wajib diisi",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password minimal 6 karakter" });
    }

    const normalizedRole = String(role).toLowerCase().trim();
    if (!VALID_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        message: "Role tidak valid (harus customer, admin, atau staff)",
      });
    }

    const normalizedStatus = VALID_STATUSES.includes(status) ? status : "Aktif";
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: normalizedRole,
      status: normalizedStatus,
    });

    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal menambahkan pengguna" });
  }
};

// @desc    Ubah role atau status pengguna (Khusus Admin)
// @route   PATCH /api/v1/users/:id
const updateUser = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Pengguna tidak ditemukan" });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "Pengguna tidak ditemukan" });
    }

    const { role, status } = req.body;

    if (role !== undefined) {
      const normalizedRole = String(role).toLowerCase().trim();
      if (!VALID_ROLES.includes(normalizedRole)) {
        return res.status(400).json({
          message: "Role tidak valid (harus customer, admin, atau staff)",
        });
      }
      user.role = normalizedRole;
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: "Status tidak valid (harus Aktif atau Nonaktif)",
        });
      }
      if (
        req.user &&
        req.user._id.toString() === user._id.toString() &&
        status === "Nonaktif"
      ) {
        return res.status(400).json({
          message: "Anda tidak dapat menonaktifkan akun admin yang sedang digunakan",
        });
      }
      user.status = status;
    }

    const updated = await user.save();
    return res.status(200).json({
      _id: updated._id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Gagal memperbarui pengguna" });
  }
};

module.exports = {
  getUsers,
  createUser,
  updateUser,
};
