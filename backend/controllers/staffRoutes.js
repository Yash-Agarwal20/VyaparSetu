const express = require("express");

const {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  exitStaff,
  rehireStaff,
} = require("../controllers/staffController");

const router = express.Router();

router.post("/", createStaff);
router.get("/", getAllStaff);
router.get("/:id", getStaffById);
router.patch("/:id", updateStaff);
router.patch("/:id/exit", exitStaff);
router.patch("/:id/rehire", rehireStaff);

module.exports = router;