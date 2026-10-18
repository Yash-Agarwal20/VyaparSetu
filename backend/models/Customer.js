const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    address: {
      type: String,
      trim: true,
      default: "",
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    customerType: {
      type: String,
      enum: ["RETAIL", "WHOLESALE"],
      default: "RETAIL",
    },

    outstanding: {
      type: Number,
      default: 0,
      min: 0,
    },

    surplusAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastCreditDate: {
      type: Date,
      default: null,
    },

    lastPaymentDate: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.index({ name: 1 });
customerSchema.index({ phone: 1 });
customerSchema.index({ outstanding: -1 });
customerSchema.index({ lastCreditDate: -1 });
customerSchema.index({ lastPaymentDate: -1 });
customerSchema.index({ surplusAmount: -1 });

module.exports = mongoose.model("Customer", customerSchema);