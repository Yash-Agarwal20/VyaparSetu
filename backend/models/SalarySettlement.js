const mongoose = require("mongoose");

const adjustmentSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
    },

    reason: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);


const salarySettlementSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
    },


    // --------------------------------------------------
    // Salary cycle
    // --------------------------------------------------

    // Example:
    // cycleStartDate = 2026-09-10
    // cycleEndDate   = 2026-10-09
    cycleStartDate: {
      type: Date,
      required: true,
    },

    cycleEndDate: {
      type: Date,
      required: true,
    },


    // --------------------------------------------------
    // Actual calculation period
    // --------------------------------------------------

    // Normally same as cycleStartDate/cycleEndDate.
    // If staff joins/leaves during a cycle, these
    // represent the actual employment period used.
    calculationStartDate: {
      type: Date,
      required: true,
    },

    calculationEndDate: {
      type: Date,
      required: true,
    },


    // --------------------------------------------------
    // Salary
    // --------------------------------------------------

    baseSalary: {
      type: Number,
      required: true,
      min: 0,
    },


    // --------------------------------------------------
    // Attendance calculation snapshot
    // --------------------------------------------------

    attendance: {
      freeAbsenceAllowance: {
        type: Number,
        required: true,
        min: 0,
      },

      absentDays: {
        type: Number,
        required: true,
        min: 0,
      },

      halfDays: {
        type: Number,
        required: true,
        min: 0,
      },

      chargeableAbsentDays: {
        type: Number,
        required: true,
        min: 0,
      },

      deduction: {
        type: Number,
        required: true,
        min: 0,
      },
    },


    // --------------------------------------------------
    // Transaction deductions
    // --------------------------------------------------

    advanceDeduction: {
      type: Number,
      required: true,
      min: 0,
    },

    goodsDeduction: {
      type: Number,
      required: true,
      min: 0,
    },


    // --------------------------------------------------
    // Manual adjustments
    // --------------------------------------------------

    adjustments: {
      type: [adjustmentSchema],
      default: [],
    },


    // --------------------------------------------------
    // Final result
    // --------------------------------------------------

    netPayable: {
      type: Number,
      required: true,
    },


    // --------------------------------------------------
    // Settlement status
    // --------------------------------------------------

    status: {
      type: String,
      enum: [
        "DRAFT",
        "CONFIRMED",
        "PAID",
      ],
      default: "DRAFT",
    },

    paidDate: {
      type: Date,
      default: null,
    },


    notes: {
      type: String,
      trim: true,
      default: "",
    },


    // --------------------------------------------------
    // Historical references
    // --------------------------------------------------

    includedAttendanceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Attendance",
      },
    ],

    includedTransactionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "StaffTransaction",
      },
    ],
  },
  {
    timestamps: true,
  }
);


// --------------------------------------------------
// Index
// --------------------------------------------------

// One salary settlement per staff member per cycle.
salarySettlementSchema.index(
  {
    staffId: 1,
    cycleStartDate: 1,
  },
  {
    unique: true,
  }
);


module.exports = mongoose.model(
  "SalarySettlement",
  salarySettlementSchema
);