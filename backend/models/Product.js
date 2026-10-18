const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },

    category: {
      type: String,
      enum: ["SEED", "PESTICIDE", "OTHER"],
      required: [true, "Product category is required"],
    },

    // Optional identification fields
    brand: {
      type: String,
      trim: true,
      default: "",
    },

    crop: {
      type: String,
      trim: true,
      default: "",
    },

    variety: {
      type: String,
      trim: true,
      default: "",
    },

    formulation: {
      type: String,
      trim: true,
      default: "",
    },

    // Known package sizes, e.g. 100ml, 500ml, 5kg
    packaging: {
      type: [String],
      default: [],
    },

    // Retained temporarily for backward compatibility.
    // We can migrate this to the separate Season model later.
    sowingSeason: {
      startMonth: {
        type: Number,
        min: 1,
        max: 12,
        default: null,
      },

      endMonth: {
        type: Number,
        min: 1,
        max: 12,
        default: null,
      },
    },

    notes: {
      type: String,
      trim: true,
      default: "",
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

// Basic lookup indexes
productSchema.index({ name: 1 });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ crop: 1 });
productSchema.index({ variety: 1 });
productSchema.index({ formulation: 1 });

module.exports = mongoose.model("Product", productSchema);