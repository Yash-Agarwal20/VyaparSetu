const mongoose = require("mongoose");

const goodsItemSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
      trim: true,
    },

    // null = price pending
    // 0 = intentionally free
    // > 0 = valued
    amount: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  { _id: false }
);

const staffTransactionSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
    },

    type: {
      type: String,
      enum: ["ADVANCE", "GOODS"],
      required: true,
    },

    // Actual date when the transaction happened
    date: {
      type: Date,
      required: true,
    },

    // Identifies which salary cycle should receive this deduction.
    //
    // Example:
    // 2026-09-10 means the salary cycle:
    // 10 Sep 2026 → 09 Oct 2026
    deductFrom: {
      cycleStartDate: {
        type: Date,
        required: true,
      },
    },

    // Used only for ADVANCE
    amount: {
      type: Number,
      default: null,
      min: 0,
    },

    // Used only for GOODS
    goods: {
      type: [goodsItemSchema],
      default: [],
    },

    note: {
      type: String,
      trim: true,
      default: "",
    },

    // We keep the record but hide it from normal queries.
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);


// --------------------------------------------------
// Validation
// --------------------------------------------------

staffTransactionSchema.pre("validate", function () {
  if (this.type === "ADVANCE") {
    if (this.amount === null || this.amount === undefined) {
      throw new Error("Amount is required for ADVANCE transaction");
    }

    if (this.goods && this.goods.length > 0) {
      throw new Error(
        "Goods cannot be provided for ADVANCE transaction"
      );
    }
  }

  if (this.type === "GOODS") {
    if (!this.goods || this.goods.length === 0) {
      throw new Error(
        "At least one good is required for GOODS transaction"
      );
    }

    if (this.amount !== null && this.amount !== undefined) {
      throw new Error(
        "Top-level amount cannot be provided for GOODS transaction"
      );
    }
  }
});


// --------------------------------------------------
// Index
// --------------------------------------------------

staffTransactionSchema.index({
  staffId: 1,
  "deductFrom.cycleStartDate": 1,
});

staffTransactionSchema.index({
  staffId: 1,
  date: -1,
});


module.exports = mongoose.model(
  "StaffTransaction",
  staffTransactionSchema
);