const mongoose = require("mongoose");

const stockItemSchema = new mongoose.Schema(
  {
    // What the invoice says
    description: {
      type: String,
      trim: true,
      default: "",
    },

    // Optional link to the Product master
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },

    // Identification snapshots from the invoice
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

    packing: {
      type: String,
      trim: true,
      default: "",
    },

    // Quantities can remain missing in drafts
    expectedQuantity: {
      type: Number,
      min: 0,
      default: null,
    },

    receivedQuantity: {
      type: Number,
      min: 0,
      default: null,
    },

    unit: {
      type: String,
      trim: true,
      default: "",
    },

    // Historical invoice pricing
    unitPrice: {
      type: Number,
      min: 0,
      default: null,
    },

    lineTotal: {
      type: Number,
      min: 0,
      default: null,
    },

    // Supplier-specific or unusual invoice information
    customFields: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },

    // Physical verification of this individual item
    verificationStatus: {
      type: String,
      enum: ["PENDING", "VERIFIED", "DISCREPANCY"],
      default: "PENDING",
    },

    verificationNote: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const stockReceiptSchema = new mongoose.Schema(
  {
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },

    invoiceNumber: {
      type: String,
      trim: true,
      default: "",
    },

    invoiceDate: {
      type: Date,
      default: null,
    },

    receivedDate: {
      type: Date,
      default: null,
    },

    uploadedAt: {
      type: Date,
      default: Date.now,
    },

    // Retained for compatibility; storage will be decided later
    invoiceImage: {
      type: String,
      default: "",
    },

    // Searchable OCR text
    extractedText: {
      type: String,
      default: "",
    },

    // Flexible OCR output
    ocrData: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },

    items: {
      type: [stockItemSchema],
      default: [],
    },

    status: {
      type: String,
      enum: [
        "DRAFT",
        "PENDING",
        "VERIFIED",
        "DISCREPANCY",
      ],
      default: "DRAFT",
    },

    finalizedAt: {
      type: Date,
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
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

// Common queries
stockReceiptSchema.index({
  supplierId: 1,
  receivedDate: -1,
});

stockReceiptSchema.index({
  status: 1,
});

stockReceiptSchema.index({
  supplierId: 1,
  invoiceNumber: 1,
});

// No unique invoice-number constraint.
// Duplicate detection will be handled by the service.

stockReceiptSchema.index({
  "items.productId": 1,
});

stockReceiptSchema.index({
  "items.brand": 1,
});

stockReceiptSchema.index({
  "items.crop": 1,
});

stockReceiptSchema.index({
  "items.variety": 1,
});

stockReceiptSchema.index({
  "items.formulation": 1,
});

module.exports = mongoose.model(
  "StockReceipt",
  stockReceiptSchema
);