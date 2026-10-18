const mongoose = require("mongoose");

const staffSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    joiningDate: {
      type: Date,
      required: true,
    },

    exitDate: {
      type: Date,
      default: null,
    },

    employmentPeriods: {
      type: [{
        startDate: { type: Date, required: true },
        endDate: { type: Date, default: null },
        exitReason: { type: String, trim: true, default: "" },
      }],
      default: [],
    },

    exitReason: {
      type: String,
      trim: true,
      default: "",
    },

    monthlySalary: {
      type: Number,
      required: true,
      min: 0,
    },

    defaultFreeAbsenceAllowance: {
      type: Number,
      default: 3,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Staff", staffSchema);