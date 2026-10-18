const mongoose = require("mongoose");

const stockCheckSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },

    // Snapshot text is retained even when productId is provided.
    description: {
      type: String,
      required: [true, "Stock description is required"],
      trim: true,
    },

    variety: {
      type: String,
      trim: true,
      default: "",
    },

    quantity: {
      type: Number,
      required: [true, "Stock quantity is required"],
      min: [0, "Stock quantity cannot be negative"],
    },

    unit: {
      type: String,
      required: [true, "Stock unit is required"],
      trim: true,
    },

    // Optional until the Season module is implemented.
    seasonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Season",
      default: null,
    },

    stockPurpose: {
      type: String,
      enum: {
        values: ["CURRENT_SEASON", "CARRY_OVER"],
        message: "Stock purpose must be CURRENT_SEASON or CARRY_OVER",
      },
      required: [true, "Stock purpose is required"],
    },

    checkedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    note: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

stockCheckSchema.index({
  productId: 1,
  checkedAt: -1,
});

stockCheckSchema.index({
  seasonId: 1,
  stockPurpose: 1,
  checkedAt: -1,
});

stockCheckSchema.index({
  stockPurpose: 1,
  checkedAt: -1,
});

module.exports = mongoose.model("StockCheck", stockCheckSchema);