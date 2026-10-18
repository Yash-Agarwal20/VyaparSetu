const express = require("express");

const {
  createAttendance,
  getAttendance,
  updateAttendance,
  deleteAttendance,
} = require("../controllers/attendanceController");

const router = express.Router();

router.post("/", createAttendance);
router.get("/", getAttendance);
router.patch("/:id", updateAttendance);
router.delete("/:id", deleteAttendance);

module.exports = router;