const mongoose = require("mongoose");

const StaffTransaction = require("../models/StaffTransaction");
const Staff = require("../models/Staff");
const { getEmploymentPeriodForDate } = require("../services/staffEmploymentService");
const { getSalaryCycle } = require("../services/salaryService");


// --------------------------------------------------
// Helper: Normalize date
// --------------------------------------------------

const normalizeDate = (date) => {
  const normalized = new Date(date);

  if (isNaN(normalized.getTime())) {
    return null;
  }

  normalized.setHours(0, 0, 0, 0);

  return normalized;
};


// --------------------------------------------------
// Helper: Validate cycle start date
// --------------------------------------------------

const validateCycleStartDate = (cycleStartDate) => {
  const date = normalizeDate(cycleStartDate);

  return date;
};


// --------------------------------------------------
// POST /api/staff-transactions
// --------------------------------------------------

const createStaffTransaction = async (req, res) => {
  try {
    const {
      staffId,
      type,
      date,
      deductFrom,
      amount,
      goods,
      note,
    } = req.body;


    // Basic validation
    if (!staffId || !type || !date || !deductFrom) {
      return res.status(400).json({
        message:
          "staffId, type, date and deductFrom are required",
      });
    }


    // Validate staff ID
    if (!mongoose.Types.ObjectId.isValid(staffId)) {
      return res.status(400).json({
        message: "Invalid staff ID",
      });
    }


    // Validate type
    if (!["ADVANCE", "GOODS"].includes(type)) {
      return res.status(400).json({
        message: "Type must be ADVANCE or GOODS",
      });
    }


    // Validate transaction date
    const transactionDate = normalizeDate(date);

    if (!transactionDate) {
      return res.status(400).json({
        message: "Invalid transaction date",
      });
    }


    // Validate salary cycle
    if (!deductFrom.cycleStartDate) {
      return res.status(400).json({
        message:
          "deductFrom.cycleStartDate is required",
      });
    }

    const cycleStartDate = validateCycleStartDate(
      deductFrom.cycleStartDate
    );

    if (!cycleStartDate) {
      return res.status(400).json({
        message: "Invalid salary cycle start date",
      });
    }


    // Find staff
    const staff = await Staff.findById(staffId);

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }
    if (!getEmploymentPeriodForDate(staff, transactionDate)) {
      return res.status(400).json({
        message: "Staff transactions can only be recorded during an employment period",
      });
    }
    const expectedCycle = getSalaryCycle(staff, transactionDate).cycleStartDate;
    if (expectedCycle.getTime() !== cycleStartDate.getTime()) {
      return res.status(400).json({
        message: "Selected salary cycle does not match the transaction date",
      });
    }

    // --------------------------------------------------
    // ADVANCE
    // --------------------------------------------------

    if (type === "ADVANCE") {
      if (amount === undefined || amount === null) {
        return res.status(400).json({
          message:
            "Amount is required for an advance",
        });
      }

      if (Number(amount) < 0) {
        return res.status(400).json({
          message:
            "Advance amount cannot be negative",
        });
      }

      if (goods && goods.length > 0) {
        return res.status(400).json({
          message:
            "Goods cannot be provided for an advance transaction",
        });
      }
    }


    // --------------------------------------------------
    // GOODS
    // --------------------------------------------------

    if (type === "GOODS") {
      if (!Array.isArray(goods) || goods.length === 0) {
        return res.status(400).json({
          message:
            "At least one good is required",
        });
      }

      if (amount !== undefined && amount !== null) {
        return res.status(400).json({
          message:
            "Top-level amount cannot be used for a goods transaction",
        });
      }

      for (const item of goods) {
        if (
          !item.description ||
          item.description.trim() === ""
        ) {
          return res.status(400).json({
            message:
              "Every good must have a description",
          });
        }

        if (
          item.amount !== null &&
          item.amount !== undefined &&
          Number(item.amount) < 0
        ) {
          return res.status(400).json({
            message:
              "Goods amount cannot be negative",
          });
        }
      }
    }


    // --------------------------------------------------
    // Create transaction
    // --------------------------------------------------

    const transaction =
      await StaffTransaction.create({
        staffId,
        type,
        date: transactionDate,

        deductFrom: {
          cycleStartDate,
        },

        amount:
          type === "ADVANCE"
            ? Number(amount)
            : undefined,

        goods:
          type === "GOODS"
            ? goods
            : undefined,

        note: note || "",
      });


    res.status(201).json({
      message:
        "Staff transaction recorded successfully",
      transaction,
    });

  } catch (error) {
    console.error(
      "Create staff transaction error:",
      error
    );

    res.status(500).json({
      message:
        "Failed to create staff transaction",
      error: error.message,
    });
  }
};


// --------------------------------------------------
// GET /api/staff-transactions
// --------------------------------------------------

const getStaffTransactions = async (req, res) => {
  try {
    const {
      staffId,
      type,
      cycleStartDate,
    } = req.query;

    const filter = {
      isDeleted: false,
    };


    // Staff filter
    if (staffId) {
      if (!mongoose.Types.ObjectId.isValid(staffId)) {
        return res.status(400).json({
          message: "Invalid staff ID",
        });
      }

      filter.staffId = staffId;
    }


    // Type filter
    if (type) {
      if (!["ADVANCE", "GOODS"].includes(type)) {
        return res.status(400).json({
          message:
            "Type must be ADVANCE or GOODS",
        });
      }

      filter.type = type;
    }


    // Salary cycle filter
    if (cycleStartDate) {
      const normalizedCycleStartDate =
        validateCycleStartDate(cycleStartDate);

      if (!normalizedCycleStartDate) {
        return res.status(400).json({
          message:
            "Invalid salary cycle start date",
        });
      }

      filter["deductFrom.cycleStartDate"] =
        normalizedCycleStartDate;
    }


    const transactions =
      await StaffTransaction.find(filter)
        .populate(
          "staffId",
          "name monthlySalary isActive joiningDate exitDate"
        )
        .sort({ date: -1 });


    res.status(200).json({
      count: transactions.length,
      transactions,
    });

  } catch (error) {
    console.error(
      "Get staff transactions error:",
      error
    );

    res.status(500).json({
      message:
        "Failed to fetch staff transactions",
      error: error.message,
    });
  }
};


// --------------------------------------------------
// PATCH /api/staff-transactions/:id
// --------------------------------------------------

const updateStaffTransaction = async (req, res) => {
  try {
    const transaction =
      await StaffTransaction.findById(
        req.params.id
      );

    if (!transaction || transaction.isDeleted) {
      return res.status(404).json({
        message:
          "Staff transaction not found",
      });
    }


    const {
      date,
      deductFrom,
      amount,
      goods,
      note,
    } = req.body;


    // --------------------------------------------------
    // Date
    // --------------------------------------------------

    if (date !== undefined) {
      const newDate = normalizeDate(date);

      if (!newDate) {
        return res.status(400).json({
          message:
            "Invalid transaction date",
        });
      }

      transaction.date = newDate;
    }


    // --------------------------------------------------
    // Salary cycle
    // --------------------------------------------------

    if (deductFrom !== undefined) {
      if (!deductFrom.cycleStartDate) {
        return res.status(400).json({
          message:
            "deductFrom.cycleStartDate is required",
        });
      }

      const newCycleStartDate =
        validateCycleStartDate(
          deductFrom.cycleStartDate
        );

      if (!newCycleStartDate) {
        return res.status(400).json({
          message:
            "Invalid salary cycle start date",
        });
      }

      transaction.deductFrom = {
        cycleStartDate: newCycleStartDate,
      };
    }


    const staff = await Staff.findById(transaction.staffId);
    if (!staff) return res.status(404).json({ message: "Staff member not found" });
    if (!getEmploymentPeriodForDate(staff, transaction.date)) {
      return res.status(400).json({ message: "Staff transactions can only be recorded during an employment period" });
    }
    const expectedCycle = getSalaryCycle(staff, transaction.date).cycleStartDate;
    if (expectedCycle.getTime() !== transaction.deductFrom.cycleStartDate.getTime()) {
      return res.status(400).json({ message: "Selected salary cycle does not match the transaction date" });
    }

    // --------------------------------------------------
    // ADVANCE
    // --------------------------------------------------

    if (transaction.type === "ADVANCE") {
      if (amount !== undefined) {
        if (Number(amount) < 0) {
          return res.status(400).json({
            message:
              "Advance amount cannot be negative",
          });
        }

        transaction.amount =
          Number(amount);
      }

      if (goods !== undefined) {
        return res.status(400).json({
          message:
            "Goods cannot be added to an advance transaction",
        });
      }
    }


    // --------------------------------------------------
    // GOODS
    // --------------------------------------------------

    if (transaction.type === "GOODS") {
      if (amount !== undefined) {
        return res.status(400).json({
          message:
            "Top-level amount cannot be used for a goods transaction",
        });
      }

      if (goods !== undefined) {
        if (
          !Array.isArray(goods) ||
          goods.length === 0
        ) {
          return res.status(400).json({
            message:
              "At least one good is required",
          });
        }

        for (const item of goods) {
          if (
            !item.description ||
            item.description.trim() === ""
          ) {
            return res.status(400).json({
              message:
                "Every good must have a description",
            });
          }

          if (
            item.amount !== null &&
            item.amount !== undefined &&
            Number(item.amount) < 0
          ) {
            return res.status(400).json({
              message:
                "Goods amount cannot be negative",
            });
          }
        }

        transaction.goods = goods;
      }
    }


    if (note !== undefined) {
      transaction.note = note;
    }


    await transaction.save();


    res.status(200).json({
      message:
        "Staff transaction updated successfully",
      transaction,
    });

  } catch (error) {
    console.error(
      "Update staff transaction error:",
      error
    );

    res.status(500).json({
      message:
        "Failed to update staff transaction",
      error: error.message,
    });
  }
};


// --------------------------------------------------
// DELETE /api/staff-transactions/:id
// --------------------------------------------------

const deleteStaffTransaction = async (
  req,
  res
) => {
  try {
    const transaction =
      await StaffTransaction.findById(
        req.params.id
      );

    if (!transaction || transaction.isDeleted) {
      return res.status(404).json({
        message:
          "Staff transaction not found",
      });
    }


    // Soft delete
    transaction.isDeleted = true;

    await transaction.save();


    res.status(200).json({
      message:
        "Staff transaction deleted successfully",
    });

  } catch (error) {
    console.error(
      "Delete staff transaction error:",
      error
    );

    res.status(500).json({
      message:
        "Failed to delete staff transaction",
      error: error.message,
    });
  }
};


module.exports = {
  createStaffTransaction,
  getStaffTransactions,
  updateStaffTransaction,
  deleteStaffTransaction,
};