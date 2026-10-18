const Staff = require("../models/Staff");
const { getEmploymentPeriods, getOpenEmploymentPeriod } = require("../services/staffEmploymentService");

// POST /api/staff
const createStaff = async (req, res) => {
  try {
    const {
      name,
      phone,
      joiningDate,
      monthlySalary,
      defaultFreeAbsenceAllowance,
      notes,
    } = req.body;

    // Basic validation
    if (!name || !joiningDate || monthlySalary === undefined) {
      return res.status(400).json({
        message: "Name, joining date and monthly salary are required",
      });
    }

    const staff = await Staff.create({
      name,
      phone,
      joiningDate,
      employmentPeriods: [{ startDate: new Date(joiningDate) }],
      monthlySalary,
      defaultFreeAbsenceAllowance,
      notes,
    });

    res.status(201).json({
      message: "Staff member created successfully",
      staff,
    });
  } catch (error) {
    console.error("Create staff error:", error);

    res.status(500).json({
      message: "Failed to create staff member",
      error: error.message,
    });
  }
};

// GET /api/staff
const getAllStaff = async (req, res) => {
  try {
    const staff = await Staff.find().sort({ isActive: -1, name: 1 });

    res.status(200).json({
      count: staff.length,
      staff,
    });
  } catch (error) {
    console.error("Get staff error:", error);

    res.status(500).json({
      message: "Failed to fetch staff",
      error: error.message,
    });
  }
};

// GET /api/staff/:id
const getStaffById = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }

    res.status(200).json({
      staff,
    });
  } catch (error) {
    console.error("Get staff by ID error:", error);

    res.status(500).json({
      message: "Failed to fetch staff member",
      error: error.message,
    });
  }
};

// PATCH /api/staff/:id
const updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }

    const {
      name,
      phone,
      joiningDate,
      monthlySalary,
      defaultFreeAbsenceAllowance,
      notes,
    } = req.body;

    // Validate joining date if it is being changed
    if (joiningDate) {
      const newJoiningDate = new Date(joiningDate);

      if (staff.exitDate && newJoiningDate > staff.exitDate) {
        return res.status(400).json({
          message: "Joining date cannot be after exit date",
        });
      }

      staff.joiningDate = newJoiningDate;
    }

    if (name !== undefined) staff.name = name;
    if (phone !== undefined) staff.phone = phone;
    if (monthlySalary !== undefined) staff.monthlySalary = monthlySalary;

    if (defaultFreeAbsenceAllowance !== undefined) {
      staff.defaultFreeAbsenceAllowance = defaultFreeAbsenceAllowance;
    }

    if (notes !== undefined) staff.notes = notes;

    await staff.save();

    res.status(200).json({
      message: "Staff member updated successfully",
      staff,
    });
  } catch (error) {
    console.error("Update staff error:", error);

    res.status(500).json({
      message: "Failed to update staff member",
      error: error.message,
    });
  }
};

// PATCH /api/staff/:id/exit
const exitStaff = async (req, res) => {
  try {
    const { exitDate, exitReason } = req.body;

    if (!exitDate) {
      return res.status(400).json({
        message: "Exit date is required",
      });
    }

    const staff = await Staff.findById(req.params.id);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }

    const newExitDate = new Date(exitDate);
    if (isNaN(newExitDate.getTime())) {
      return res.status(400).json({ message: "Invalid exit date" });
    }
    newExitDate.setHours(0, 0, 0, 0);

    const openPeriod = getOpenEmploymentPeriod(staff);
    if (!openPeriod) {
      return res.status(409).json({ message: "Staff member is not currently employed" });
    }
    const periodStart = new Date(openPeriod.startDate);
    periodStart.setHours(0, 0, 0, 0);
    if (newExitDate < periodStart) {
      return res.status(400).json({ message: "Exit date cannot be before current employment start date" });
    }

    const periods = getEmploymentPeriods(staff);
    const periodIndex = periods.findIndex((period) => !period.endDate);
    periods[periodIndex].endDate = newExitDate;
    periods[periodIndex].exitReason = exitReason || "";
    staff.employmentPeriods = periods;
    staff.exitDate = newExitDate;
    staff.exitReason = exitReason || "";
    staff.isActive = false;

    await staff.save();

    res.status(200).json({
      message: "Staff member marked as exited",
      staff,
    });
  } catch (error) {
    console.error("Exit staff error:", error);

    res.status(500).json({
      message: "Failed to mark staff as exited",
      error: error.message,
    });
  }
};

const rehireStaff = async (req, res) => {
  try {
    const { joiningDate } = req.body;
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: "Staff member not found" });
    if (staff.isActive) return res.status(409).json({ message: "Staff member is already active" });
    if (!joiningDate) return res.status(400).json({ message: "New joining date is required" });

    const newStartDate = new Date(joiningDate);
    if (isNaN(newStartDate.getTime())) return res.status(400).json({ message: "Invalid new joining date" });
    newStartDate.setHours(0, 0, 0, 0);

    const periods = getEmploymentPeriods(staff);
    const lastPeriod = periods[periods.length - 1];
    if (!lastPeriod?.endDate) {
      return res.status(409).json({ message: "Previous employment period must have an exit date before rehire" });
    }
    const lastExitDate = new Date(lastPeriod.endDate);
    lastExitDate.setHours(0, 0, 0, 0);
    if (newStartDate <= lastExitDate) {
      return res.status(400).json({ message: "Rehire date must be after the previous exit date" });
    }

    periods.push({ startDate: newStartDate, endDate: null, exitReason: "" });
    staff.employmentPeriods = periods;
    staff.isActive = true;
    staff.exitDate = null;
    staff.exitReason = "";
    await staff.save();

    return res.status(200).json({ message: "Staff member rehired successfully", staff });
  } catch (error) {
    console.error("Rehire staff error:", error);
    return res.status(500).json({ message: "Failed to rehire staff member", error: error.message });
  }
};
module.exports = {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  exitStaff,
  rehireStaff,
};