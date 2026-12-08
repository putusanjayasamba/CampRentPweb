const express = require("express");
const router = express.Router();
const { getUsers, createUser, updateUser } = require("../controllers/userController");
const { protect, authorize } = require("../middleware/auth");

// Semua endpoint manajemen pengguna khusus untuk Admin
router.use(protect, authorize("admin"));

router.get("/", getUsers);
router.post("/", createUser);
router.patch("/:id", updateUser);

module.exports = router;
