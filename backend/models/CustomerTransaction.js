const mongoose = require("mongoose");

const customerGoodSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
      trim: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
  }
);

const customerTransactionSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    type: {
      type: String,
      enum: ["CREDIT", "PAYMENT"],
      required: true,
    },

    date: {
      type: Date,
      required: true,
      default: Date.now,
    },

    // Used only for CREDIT transactions
    goods: {
      type: [customerGoodSchema],
      default: undefined,
    },

    // Used only for PAYMENT transactions
    amount: {
      type: Number,
      min: 0,
      default: null,
    },

    // Amount of payment actually used to reduce outstanding
    appliedToOutstanding: {
      type: Number,
      min: 0,
      default: null,
    },

    // Amount left over after outstanding was cleared
    // and added to customer surplus
    surplusAmount: {
      type: Number,
      min: 0,
      default: null,
    },

    note: {
      type: String,
      trim: true,
      default: "",
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

customerTransactionSchema.pre("validate", function () {
  if (this.type === "CREDIT") {
    if (!this.goods || this.goods.length === 0) {
      this.invalidate(
        "goods",
        "At least one good is required for a credit transaction."
      );
    }

    if (this.amount !== null && this.amount !== undefined) {
      this.invalidate(
        "amount",
        "Amount should not be used for a credit transaction."
      );
    }

    if (
      this.appliedToOutstanding !== null &&
      this.appliedToOutstanding !== undefined
    ) {
      this.invalidate(
        "appliedToOutstanding",
        "Applied outstanding amount is not allowed for a credit transaction."
      );
    }

    if (
      this.surplusAmount !== null &&
      this.surplusAmount !== undefined
    ) {
      this.invalidate(
        "surplusAmount",
        "Surplus amount is not allowed for a credit transaction."
      );
    }
  }

  if (this.type === "PAYMENT") {
    if (this.amount === null || this.amount === undefined) {
      this.invalidate(
        "amount",
        "Amount is required for a payment."
      );
    }

    if (this.goods && this.goods.length > 0) {
      this.invalidate(
        "goods",
        "Goods are not allowed for a payment."
      );
    }

    if (
      this.appliedToOutstanding === null ||
      this.appliedToOutstanding === undefined
    ) {
      this.invalidate(
        "appliedToOutstanding",
        "Applied outstanding amount is required for a payment."
      );
    }

    if (
      this.surplusAmount === null ||
      this.surplusAmount === undefined
    ) {
      this.invalidate(
        "surplusAmount",
        "Surplus amount is required for a payment."
      );
    }
  }
});

customerTransactionSchema.index({
  customerId: 1,
  date: -1,
});

customerTransactionSchema.index({
  customerId: 1,
  type: 1,
  date: -1,
});

module.exports = mongoose.model(
  "CustomerTransaction",
  customerTransactionSchema
);