const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const Staff = require("../models/Staff");
const { getEmploymentPeriodForDate } = require("../services/staffEmploymentService");

// Convert any supplied date into the start of that calendar day
const normalizeDate = (date) => {
  const normalized = new Date(date);

  if (isNaN(normalized.getTime())) {
    return null;
  }

  normalized.setHours(0, 0, 0, 0);

  return normalized;
};


// POST /api/attendance
const createAttendance = async (req, res) => {
  try {
    const { staffId, date, status, note } = req.body;

    // Required fields
    if (!staffId || !date || !status) {
      return res.status(400).json({
        message: "staffId, date and status are required",
      });
    }

    // Validate MongoDB ID
    if (!mongoose.Types.ObjectId.isValid(staffId)) {
      return res.status(400).json({
        message: "Invalid staff ID",
      });
    }

    // Validate status
    if (!["ABSENT", "HALF_DAY"].includes(status)) {
      return res.status(400).json({
        message: "Status must be ABSENT or HALF_DAY",
      });
    }

    const normalizedDate = normalizeDate(date);

    if (!normalizedDate) {
      return res.status(400).json({
        message: "Invalid attendance date",
      });
    }

    // Find staff
    const staff = await Staff.findById(staffId);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }

    if (!getEmploymentPeriodForDate(staff, normalizedDate)) {
      return res.status(400).json({
        message: "Attendance can only be recorded during an employment period",
      });
    }

    // Check whether attendance already exists
    const existingAttendance = await Attendance.findOne({
      staffId,
      date: normalizedDate,
    });

    if (existingAttendance) {
      return res.status(409).json({
        message: "Attendance already exists for this staff member on this date",
        attendance: existingAttendance,
      });
    }

    const attendance = await Attendance.create({
      staffId,
      date: normalizedDate,
      status,
      note: note || "",
    });

    res.status(201).json({
      message: "Attendance recorded successfully",
      attendance,
    });
  } catch (error) {
    console.error("Create attendance error:", error);

    // Handles MongoDB duplicate-key error as an extra safety layer
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Attendance already exists for this staff member on this date",
      });
    }

    res.status(500).json({
      message: "Failed to record attendance",
      error: error.message,
    });
  }
};


// GET /api/attendance
const getAttendance = async (req, res) => {
  try {
    const { staffId, month, year } = req.query;

    const filter = {};

    // Optional staff filter
    if (staffId) {
      if (!mongoose.Types.ObjectId.isValid(staffId)) {
        return res.status(400).json({
          message: "Invalid staff ID",
        });
      }

      filter.staffId = staffId;
    }

    // Optional month/year filter
    if (month !== undefined || year !== undefined) {
      if (month === undefined || year === undefined) {
        return res.status(400).json({
          message: "Both month and year are required for date filtering",
        });
      }

      const numericMonth = Number(month);
      const numericYear = Number(year);

      if (
        !Number.isInteger(numericMonth) ||
        numericMonth < 1 ||
        numericMonth > 12
      ) {
        return res.status(400).json({
          message: "Month must be between 1 and 12",
        });
      }

      if (!Number.isInteger(numericYear) || numericYear < 2000) {
        return res.status(400).json({
          message: "Invalid year",
        });
      }

      // Month is 0-indexed in JavaScript
      const startDate = new Date(numericYear, numericMonth - 1, 1);

      const endDate = new Date(numericYear, numericMonth, 1);

      filter.date = {
        $gte: startDate,
        $lt: endDate,
      };
    }

    const attendance = await Attendance.find(filter)
      .populate("staffId", "name monthlySalary isActive")
      .sort({ date: -1 });

    res.status(200).json({
      count: attendance.length,
      attendance,
    });
  } catch (error) {
    console.error("Get attendance error:", error);

    res.status(500).json({
      message: "Failed to fetch attendance",
      error: error.message,
    });
  }
};


// PATCH /api/attendance/:id
const updateAttendance = async (req, res) => {
  try {
    const { status, date, note } = req.body;

    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({
        message: "Attendance record not found",
      });
    }

    // Validate status if supplied
    if (status !== undefined) {
      if (!["ABSENT", "HALF_DAY"].includes(status)) {
        return res.status(400).json({
          message: "Status must be ABSENT or HALF_DAY",
        });
      }

      attendance.status = status;
    }

    // Change date if supplied
    if (date !== undefined) {
      const normalizedDate = normalizeDate(date);

      if (!normalizedDate) {
        return res.status(400).json({
          message: "Invalid attendance date",
        });
      }

      const staff = await Staff.findById(attendance.staffId);

      if (!staff) {
        return res.status(404).json({
          message: "Staff member not found",
        });
      }

      if (!getEmploymentPeriodForDate(staff, normalizedDate)) {
        return res.status(400).json({
          message: "Attendance can only be recorded during an employment period",
        });
      }

      // Check whether another record already uses this date
      const duplicate = await Attendance.findOne({
        staffId: attendance.staffId,
        date: normalizedDate,
        _id: { $ne: attendance._id },
      });

      if (duplicate) {
        return res.status(409).json({
          message: "Attendance already exists for this staff member on this date",
        });
      }

      attendance.date = normalizedDate;
    }

    if (note !== undefined) {
      attendance.note = note;
    }

    await attendance.save();

    res.status(200).json({
      message: "Attendance updated successfully",
      attendance,
    });
  } catch (error) {
    console.error("Update attendance error:", error);

    res.status(500).json({
      message: "Failed to update attendance",
      error: error.message,
    });
  }
};


// DELETE /api/attendance/:id
const deleteAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({
        message: "Attendance record not found",
      });
    }

    await Attendance.findByIdAndDelete(req.params.id);

    res.status(200).json({
      message: "Attendance record deleted successfully. Staff is now considered present for this date.",
    });
  } catch (error) {
    console.error("Delete attendance error:", error);

    res.status(500).json({
      message: "Failed to delete attendance record",
      error: error.message,
    });
  }
};


module.exports = {
  createAttendance,
  getAttendance,
  updateAttendance,
  deleteAttendance,
};