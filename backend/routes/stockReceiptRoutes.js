
const express = require("express");
const router = express.Router();

const stockReceiptController = require(
  "../controllers/stockReceiptController"
);

// Create a new draft receipt
router.post("/", stockReceiptController.createDraft);

// Get all receipts (supports query filters)
router.get("/", stockReceiptController.getStockReceipts);

// Get a single receipt by ID
router.get("/:id", stockReceiptController.getStockReceiptById);

// Update a draft receipt
router.put("/:id", stockReceiptController.updateDraft);

// Finalize a draft receipt
router.post("/:id/finalize", stockReceiptController.finalizeReceipt);

// Verify an individual item
router.patch(
  "/:id/items/:itemId/verify",
  stockReceiptController.verifyItem
);

router.patch(
  "/:id/items/:itemId/reopen",
  stockReceiptController.reopenVerifiedItem
);

// Resolve an item's discrepancy
router.patch(
  "/:id/items/:itemId/resolve",
  stockReceiptController.resolveDiscrepancy
);

module.exports = router;
