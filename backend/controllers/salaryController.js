const {
  calculateSalary,
} = require("../services/salaryService");

const SalarySettlement = require("../models/SalarySettlement");

// ==================================================
// CALCULATE SALARY
// ==================================================

const calculateSalaryController = async (req, res) => {
  try {
    const {
      staffId,
      referenceDate,
      adjustments,
    } = req.body;

    // ----------------------------------------------
    // Basic validation
    // ----------------------------------------------

    if (!staffId) {
      return res.status(400).json({
        message: "staffId is required",
      });
    }

    // ----------------------------------------------
    // Calculate salary
    // ----------------------------------------------

    const result = await calculateSalary({
      staffId,
      referenceDate: referenceDate
        ? new Date(referenceDate)
        : new Date(),
      adjustments: adjustments || [],
    });

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(200).json({
      message: "Salary calculated successfully",
      salary: result,
    });
  } catch (error) {
    console.error("Salary calculation error:", error);

    return res.status(400).json({
      message: error.message,
    });
  }
};

// ==================================================
// CREATE SALARY SETTLEMENT
// ==================================================

const createSalarySettlement = async (req, res) => {
  try {
    const {
      staffId,
      referenceDate,
      adjustments,
      notes,
    } = req.body;

    // ----------------------------------------------
    // Basic validation
    // ----------------------------------------------

    if (!staffId) {
      return res.status(400).json({
        message: "staffId is required",
      });
    }

    // ----------------------------------------------
    // Calculate salary
    // ----------------------------------------------

    const result = await calculateSalary({
      staffId,
      referenceDate: referenceDate
        ? new Date(referenceDate)
        : new Date(),
      adjustments: adjustments || [],
    });

    if (!result.calculationPeriod.settlementEligible) {
      return res.status(400).json({
        message: "Salary drafts can be created only after the 30-day cycle is complete or the staff member's employment period has ended",
      });
    }

    // ----------------------------------------------
    // Don't create settlement if pending
    // staff goods prices exist
    // ----------------------------------------------

    if (result.transactions.pendingGoodsCount > 0) {
      return res.status(400).json({
        message:
          "Cannot create salary settlement because some staff goods have pending prices",
        pendingGoods:
          result.transactions.pendingGoods,
      });
    }

    // ----------------------------------------------
    // Create settlement
    // ----------------------------------------------

    const settlement =
      await SalarySettlement.create({
        staffId: result.staff.id,

        cycleStartDate:
          result.cycle.cycleStartDate,

        cycleEndDate:
          result.cycle.cycleEndDate,

        calculationStartDate:
          result.calculationPeriod.calculationStartDate,

        calculationEndDate:
          result.calculationPeriod.calculationEndDate,

        baseSalary:
          result.salary.baseSalary,

        attendance: {
          freeAbsenceAllowance:
            result.attendance.freeAbsenceAllowance,

          absentDays:
            result.attendance.absentDays,

          halfDays:
            result.attendance.halfDays,

          chargeableAbsentDays:
            result.attendance.chargeableAbsentDays,

          deduction:
            result.attendance.deduction,
        },

        advanceDeduction:
          result.transactions.advanceDeduction,

        goodsDeduction:
          result.transactions.goodsDeduction,

        adjustments:
          result.adjustments,

        netPayable:
          result.netPayable,

        status: "DRAFT",

        notes: notes || "",

        includedAttendanceIds:
          result.includedAttendanceIds,

        includedTransactionIds:
          result.includedTransactionIds,
      });

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(201).json({
      message:
        "Salary settlement created successfully",
      settlement,
    });
  } catch (error) {
    console.error(
      "Salary settlement creation error:",
      error
    );

    // Duplicate cycle
    if (error.code === 11000) {
      return res.status(409).json({
        message:
          "A salary settlement already exists for this staff member and salary cycle",
      });
    }

    return res.status(400).json({
      message: error.message,
    });
  }
};

// ==================================================
// GET ALL SALARY SETTLEMENTS
// ==================================================

const getSalarySettlements = async (req, res) => {
  try {
    const {
      staffId,
      status,
    } = req.query;

    // ----------------------------------------------
    // Build filter
    // ----------------------------------------------

    const filter = {};

    if (staffId) {
      filter.staffId = staffId;
    }

    if (status) {
      filter.status = status;
    }

    // ----------------------------------------------
    // Fetch settlements
    // ----------------------------------------------

    const settlements =
      await SalarySettlement.find(filter)
        .populate(
          "staffId",
          "name phone monthlySalary"
        )
        .sort({
          cycleStartDate: -1,
        });

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(200).json({
      count: settlements.length,
      settlements,
    });
  } catch (error) {
    console.error(
      "Get salary settlements error:",
      error
    );

    return res.status(500).json({
      message: "Failed to fetch salary settlements",
    });
  }
};

// ==================================================
// GET SINGLE SALARY SETTLEMENT
// ==================================================

const getSalarySettlementById = async (req, res) => {
  try {
    const {
      id,
    } = req.params;

    // ----------------------------------------------
    // Find settlement
    // ----------------------------------------------

    const settlement =
      await SalarySettlement.findById(id)
        .populate(
          "staffId",
          "name phone monthlySalary"
        )
        .populate(
          "includedAttendanceIds",
          "date status note"
        )
        .populate(
          "includedTransactionIds"
        );

    // ----------------------------------------------
    // Not found
    // ----------------------------------------------

    if (!settlement) {
      return res.status(404).json({
        message: "Salary settlement not found",
      });
    }

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(200).json({
      settlement,
    });
  } catch (error) {
    console.error(
      "Get salary settlement error:",
      error
    );

    return res.status(400).json({
      message: error.message,
    });
  }
};

// ==================================================
// CONFIRM SALARY SETTLEMENT
// ==================================================

const deleteDraftSalarySettlement = async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await SalarySettlement.findOneAndDelete({
      _id: id,
      status: "DRAFT",
    });

    if (!deleted) {
      const exists = await SalarySettlement.exists({ _id: id });

      if (!exists) {
        return res.status(404).json({
          message: "Salary settlement not found",
        });
      }

      return res.status(409).json({
        message: "Only draft salary settlements can be deleted",
      });
    }

    return res.status(200).json({
      message: "Draft salary settlement deleted successfully",
    });
  } catch (error) {
    console.error("Delete draft salary settlement error:", error);

    return res.status(400).json({
      message: error.message,
    });
  }
};

const confirmSalarySettlement = async (req, res) => {
  try {
    const { id } = req.params;

    // ----------------------------------------------
    // Find settlement
    // ----------------------------------------------

    const settlement =
      await SalarySettlement.findById(id);

    if (!settlement) {
      return res.status(404).json({
        message: "Salary settlement not found",
      });
    }

    // ----------------------------------------------
    // Check current status
    // ----------------------------------------------

    if (settlement.status !== "DRAFT") {
      return res.status(400).json({
        message:
          `Salary settlement cannot be confirmed because its current status is ${settlement.status}`,
      });
    }

    // ----------------------------------------------
    // Confirm settlement
    // ----------------------------------------------

    settlement.status = "CONFIRMED";

    await settlement.save();

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(200).json({
      message:
        "Salary settlement confirmed successfully",
      settlement,
    });
  } catch (error) {
    console.error(
      "Confirm salary settlement error:",
      error
    );

    return res.status(400).json({
      message: error.message,
    });
  }
};

// ==================================================
// MARK SALARY SETTLEMENT AS PAID
// ==================================================

const paySalarySettlement = async (req, res) => {
  try {
    const { id } = req.params;
    const { paidDate } = req.body;

    // ----------------------------------------------
    // Find settlement
    // ----------------------------------------------

    const settlement =
      await SalarySettlement.findById(id);

    if (!settlement) {
      return res.status(404).json({
        message: "Salary settlement not found",
      });
    }

    // ----------------------------------------------
    // Check current status
    // ----------------------------------------------

    if (settlement.status !== "CONFIRMED") {
      return res.status(400).json({
        message:
          `Salary settlement cannot be paid because its current status is ${settlement.status}`,
      });
    }

    // ----------------------------------------------
    // Determine paid date
    // ----------------------------------------------

    const finalPaidDate = paidDate
      ? new Date(paidDate)
      : new Date();

    // Validate date
    if (isNaN(finalPaidDate.getTime())) {
      return res.status(400).json({
        message: "Invalid paidDate",
      });
    }

    // ----------------------------------------------
    // Mark as paid
    // ----------------------------------------------

    settlement.status = "PAID";
    settlement.paidDate = finalPaidDate;

    await settlement.save();

    // ----------------------------------------------
    // Response
    // ----------------------------------------------

    return res.status(200).json({
      message:
        "Salary settlement marked as paid successfully",
      settlement,
    });
  } catch (error) {
    console.error(
      "Pay salary settlement error:",
      error
    );

    return res.status(400).json({
      message: error.message,
    });
  }
};

module.exports = {
  calculateSalaryController,
  createSalarySettlement,
  getSalarySettlements,
  getSalarySettlementById,
  confirmSalarySettlement,
  paySalarySettlement,
  deleteDraftSalarySettlement,
};