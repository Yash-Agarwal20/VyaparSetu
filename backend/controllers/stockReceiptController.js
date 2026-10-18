
const stockReceiptService = require("../services/stockReceiptService");

// Map service errors to appropriate HTTP status codes.
const getErrorStatus = (error) => {
  if (error.statusCode) {
    return error.statusCode;
  }

  const message = error.message || "";

  if (message.includes("not found")) {
    return 404;
  }

  if (
    message.startsWith("Invalid ") ||
    message.includes("required") ||
    message.includes("Only ") ||
    message.includes("already been") ||
    message.includes("does not currently") ||
    message.includes("does not have") ||
    message.includes("Cannot create or finalize") ||
    message.includes("must be a valid") ||
    message.includes("must be a non-negative") ||
    message.includes("must be a valid non-negative") ||
    message.includes("must be verified")
  ) {
    return 400;
  }

  return 500;
};

const handleError = (res, error) => {
  const statusCode = getErrorStatus(error);

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500
        ? "An internal server error occurred"
        : error.message,
  });
};

// POST /api/stock-receipts
const createDraft = async (req, res) => {
  try {
    const receipt = await stockReceiptService.createDraft(
      req.body
    );

    return res.status(201).json({
      success: true,
      message: "Stock receipt draft created successfully",
      receipt,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PUT /api/stock-receipts/:id
const updateDraft = async (req, res) => {
  try {
    const receipt = await stockReceiptService.updateDraft(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Stock receipt draft updated successfully",
      receipt,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/stock-receipts/:id/finalize
const finalizeReceipt = async (req, res) => {
  try {
    const result = await stockReceiptService.finalizeReceipt(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message: "Stock receipt finalized successfully",
      receipt: result.receipt,
      duplicateWarnings: result.duplicateWarnings,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/stock-receipts/:id/items/:itemId/verify
const verifyItem = async (req, res) => {
  try {
    const result = await stockReceiptService.verifyItem(
      req.params.id,
      req.params.itemId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message:
        result.item.verificationStatus === "DISCREPANCY"
          ? "Quantity discrepancy detected"
          : "Stock receipt item verified successfully",
      receipt: result.receipt,
      item: result.item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/stock-receipts/:id/items/:itemId/resolve
const resolveDiscrepancy = async (req, res) => {
  try {
    const result =
      await stockReceiptService.resolveDiscrepancy(
        req.params.id,
        req.params.itemId,
        req.body
      );

    return res.status(200).json({
      success: true,
      message:
        "Discrepancy resolution recorded. The item is pending re-verification.",
      receipt: result.receipt,
      item: result.item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/stock-receipts/:id/items/:itemId/reopen
const reopenVerifiedItem = async (req, res) => {
  try {
    const result = await stockReceiptService.reopenVerifiedItem(
      req.params.id,
      req.params.itemId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message:
        "Verified item reopened for review. Verify it again when the review is complete.",
      receipt: result.receipt,
      item: result.item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/stock-receipts
const getStockReceipts = async (req, res) => {
  try {
    const receipts =
      await stockReceiptService.getStockReceipts(req.query);

    return res.status(200).json({
      success: true,
      count: receipts.length,
      receipts,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/stock-receipts/:id
const getStockReceiptById = async (req, res) => {
  try {
    const receipt =
      await stockReceiptService.getStockReceiptById(
        req.params.id
      );

    return res.status(200).json({
      success: true,
      receipt,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  createDraft,
  updateDraft,
  finalizeReceipt,
  verifyItem,
  resolveDiscrepancy,
  reopenVerifiedItem,
  getStockReceipts,
  getStockReceiptById,
};
