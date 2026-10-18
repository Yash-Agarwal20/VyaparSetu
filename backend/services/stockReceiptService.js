
const mongoose = require("mongoose");
const StockReceipt = require("../models/StockReceipt");
const Supplier = require("../models/Supplier");

const RECEIPT_EDITABLE_FIELDS = [
  "supplierId",
  "invoiceNumber",
  "invoiceDate",
  "receivedDate",
  "uploadedAt",
  "invoiceImage",
  "extractedText",
  "ocrData",
  "items",
  "notes",
];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const requireReceiptId = (receiptId) => {
  if (!isValidId(receiptId)) {
    throw new Error("Invalid stock receipt ID");
  }
};

const getReceiptOrThrow = async (receiptId) => {
  requireReceiptId(receiptId);

  const receipt = await StockReceipt.findById(receiptId);

  if (!receipt) {
    throw new Error("Stock receipt not found");
  }

  return receipt;
};

const validateSupplier = async (supplierId) => {
  if (!supplierId || !isValidId(supplierId)) {
    throw new Error("A valid supplier is required");
  }

  const supplier = await Supplier.findById(supplierId);

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  if (!supplier.isActive) {
    throw new Error("Cannot create or finalize a receipt for an inactive supplier");
  }

  return supplier;
};

const pickReceiptFields = (data = {}) => {
  const picked = {};

  for (const field of RECEIPT_EDITABLE_FIELDS) {
    if (data[field] !== undefined) {
      picked[field] = data[field];
    }
  }

  return picked;
};

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getDuplicateWarnings = async (receipt) => {
  const invoiceNumber = (receipt.invoiceNumber || "").trim();

  if (!invoiceNumber || !receipt.supplierId) {
    return [];
  }

  const query = {
    _id: { $ne: receipt._id },
    supplierId: receipt.supplierId,
    invoiceNumber: {
      $regex: `^${escapeRegex(invoiceNumber)}$`,
      $options: "i",
    },
  };

  if (receipt.invoiceDate) {
    const start = new Date(receipt.invoiceDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(receipt.invoiceDate);
    end.setHours(23, 59, 59, 999);

    query.invoiceDate = {
      $gte: start,
      $lte: end,
    };
  }

  const matches = await StockReceipt.find(query)
    .select("_id invoiceNumber invoiceDate receivedDate status")
    .limit(10)
    .lean();

  if (!matches.length) {
    return [];
  }

  return [
    {
      type: "POSSIBLE_DUPLICATE_INVOICE",
      message:
        "A receipt with this supplier and invoice number already exists. Review it before proceeding.",
      matches,
    },
  ];
};

// Create a draft. Incomplete invoice information is allowed.
const createDraft = async (data = {}) => {
  const fields = pickReceiptFields(data);

  if (
    fields.supplierId !== undefined &&
    fields.supplierId !== null
  ) {
    await validateSupplier(fields.supplierId);
  }

  fields.status = "DRAFT";
  fields.finalizedAt = null;
  fields.verifiedAt = null;
  fields.verifiedBy = null;

  if (Array.isArray(fields.items)) {
    fields.items = fields.items.map((item) => ({
      ...item,
      verificationStatus: "PENDING",
      verificationNote: item.verificationNote || "",
    }));
  }

  return StockReceipt.create(fields);
};

// Update drafts only.
const updateDraft = async (receiptId, updates = {}) => {
  const receipt = await getReceiptOrThrow(receiptId);

  if (receipt.status !== "DRAFT") {
    throw new Error(
      "Only DRAFT stock receipts can be edited. Finalized receipts must use the verification workflow."
    );
  }

  const fields = pickReceiptFields(updates);

  if (
    fields.supplierId !== undefined &&
    fields.supplierId !== null
  ) {
    await validateSupplier(fields.supplierId);
  }

  for (const [key, value] of Object.entries(fields)) {
    receipt[key] = value;
  }

  if (fields.items !== undefined) {
    receipt.items.forEach((item) => {
      item.verificationStatus = "PENDING";
      item.verificationNote = item.verificationNote || "";
    });
  }

  await receipt.save();

  return receipt;
};

// Finalize a draft and return possible duplicate warnings.
const finalizeReceipt = async (receiptId) => {
  const receipt = await getReceiptOrThrow(receiptId);

  if (receipt.status !== "DRAFT") {
    throw new Error("Only DRAFT stock receipts can be finalized");
  }

  await validateSupplier(receipt.supplierId);

  if (!receipt.receivedDate) {
    throw new Error(
      "Received date is required before finalizing the receipt"
    );
  }

  if (!Array.isArray(receipt.items) || receipt.items.length === 0) {
    throw new Error(
      "At least one item is required before finalizing the receipt"
    );
  }

  const itemWithoutDescription = receipt.items.findIndex(
    (item) =>
      !item.description ||
      !item.description.trim()
  );

  if (itemWithoutDescription !== -1) {
    throw new Error(
      `Description is required for item ${itemWithoutDescription + 1}`
    );
  }

  const itemWithoutExpectedQuantity = receipt.items.findIndex((item) =>
    item.expectedQuantity === null ||
    item.expectedQuantity === undefined ||
    !Number.isFinite(Number(item.expectedQuantity)) ||
    Number(item.expectedQuantity) < 0
  );

  if (itemWithoutExpectedQuantity !== -1) {
    throw new Error(
      `Invoice quantity is required for item ${itemWithoutExpectedQuantity + 1} before finalizing`
    );
  }

  const itemWithoutUnit = receipt.items.findIndex(
    (item) => !item.unit || !item.unit.trim()
  );

  if (itemWithoutUnit !== -1) {
    throw new Error(
      `Unit is required for item ${itemWithoutUnit + 1} before finalizing`
    );
  }

  receipt.status = "PENDING";
  receipt.finalizedAt = new Date();
  receipt.verifiedAt = null;
  receipt.verifiedBy = null;

  receipt.items.forEach((item) => {
    item.verificationStatus = "PENDING";
  });

  await receipt.save();

  const duplicateWarnings = await getDuplicateWarnings(receipt);

  return {
    receipt,
    duplicateWarnings,
  };
};

// Validate the quantities needed for physical verification.
const validateQuantitiesForVerification = (item) => {
  if (
    item.expectedQuantity === null ||
    item.expectedQuantity === undefined
  ) {
    throw new Error(
      "Expected quantity is required before this item can be verified"
    );
  }

  if (
    item.receivedQuantity === null ||
    item.receivedQuantity === undefined
  ) {
    throw new Error(
      "Received quantity is required before this item can be verified"
    );
  }

  if (
    !Number.isFinite(Number(item.expectedQuantity)) ||
    Number(item.expectedQuantity) < 0
  ) {
    throw new Error(
      "Expected quantity must be a valid non-negative number"
    );
  }

  if (
    !Number.isFinite(Number(item.receivedQuantity)) ||
    Number(item.receivedQuantity) < 0
  ) {
    throw new Error(
      "Received quantity must be a valid non-negative number"
    );
  }

  if (!item.unit || !item.unit.trim()) {
    throw new Error(
      "Unit is required before this item can be verified"
    );
  }
};

// Recalculate the overall receipt status from its item statuses.
const refreshReceiptStatus = (receipt) => {
  const hasDiscrepancy = receipt.items.some(
    (item) => item.verificationStatus === "DISCREPANCY"
  );

  const allVerified =
    receipt.items.length > 0 &&
    receipt.items.every(
      (item) => item.verificationStatus === "VERIFIED"
    );

  if (hasDiscrepancy) {
    receipt.status = "DISCREPANCY";
    receipt.verifiedAt = null;
  } else if (allVerified) {
    receipt.status = "VERIFIED";
    receipt.verifiedAt = new Date();
  } else {
    receipt.status = "PENDING";
    receipt.verifiedAt = null;
  }
};

const appendHistory = (existing, entry) => {
  const previous = (existing || "").trim();

  return previous
    ? `${previous}\n${entry}`
    : entry;
};

// Verify an individual embedded item using its subdocument ID.
const verifyItem = async (receiptId, itemId, data = {}) => {
  const receipt = await getReceiptOrThrow(receiptId);

  if (!["PENDING", "DISCREPANCY"].includes(receipt.status)) {
    throw new Error(
      "Only PENDING or DISCREPANCY receipts can be verified"
    );
  }

  if (!isValidId(itemId)) {
    throw new Error("Invalid stock receipt item ID");
  }

  const item = receipt.items.id(itemId);

  if (!item) {
    throw new Error("Stock receipt item not found");
  }

  if (item.verificationStatus === "VERIFIED") {
    throw new Error("This item has already been verified");
  }

  if (item.expectedQuantity === null || item.expectedQuantity === undefined) {
    const expectedQuantity = data.expectedQuantity;
    if (
      expectedQuantity === undefined ||
      expectedQuantity === null ||
      expectedQuantity === "" ||
      !Number.isFinite(Number(expectedQuantity)) ||
      Number(expectedQuantity) < 0
    ) {
      throw new Error(
        "Invoice quantity is required. Enter the quantity from the supplier invoice before verifying this item."
      );
    }

    item.expectedQuantity = Number(expectedQuantity);
    item.verificationNote = appendHistory(
      item.verificationNote,
      `Invoice quantity recorded during verification: ${item.expectedQuantity} ${data.unit || item.unit}.`
    );
  } else if (data.expectedQuantity !== undefined) {
    throw new Error(
      "Invoice quantity is already recorded and cannot be changed during physical verification"
    );
  }

  if (data.receivedQuantity !== undefined) {
    item.receivedQuantity = data.receivedQuantity;
  }

  if (data.unit !== undefined) {
    item.unit = data.unit;
  }

  if (data.verificationNote !== undefined) {
    item.verificationNote = data.verificationNote;
  }

  validateQuantitiesForVerification(item);

  if (
    Number(item.expectedQuantity) ===
    Number(item.receivedQuantity)
  ) {
    item.verificationStatus = "VERIFIED";

    item.verificationNote = appendHistory(
      item.verificationNote,
      `Verification passed: invoice expected ${item.expectedQuantity} ${item.unit}; received ${item.receivedQuantity} ${item.unit}.`
    );
  } else {
    item.verificationStatus = "DISCREPANCY";

    item.verificationNote = appendHistory(
      item.verificationNote,
      `Quantity mismatch: invoice expected ${item.expectedQuantity} ${item.unit}; received ${item.receivedQuantity} ${item.unit}.`
    );
  }

  refreshReceiptStatus(receipt);

  await receipt.save();

  return {
    receipt,
    item,
  };
};

// Resolve a discrepancy without erasing its original history.
// The item must be verified again after resolution.
const resolveDiscrepancy = async (
  receiptId,
  itemId,
  data = {}
) => {
  const receipt = await getReceiptOrThrow(receiptId);

  if (receipt.status !== "DISCREPANCY") {
    throw new Error(
      "The receipt does not currently have an unresolved discrepancy"
    );
  }

  if (!isValidId(itemId)) {
    throw new Error("Invalid stock receipt item ID");
  }

  const item = receipt.items.id(itemId);

  if (!item) {
    throw new Error("Stock receipt item not found");
  }

  if (item.verificationStatus !== "DISCREPANCY") {
    throw new Error(
      "This item does not have an unresolved discrepancy"
    );
  }

  const resolutionNote =
    typeof data.resolutionNote === "string"
      ? data.resolutionNote.trim()
      : "";

  if (!resolutionNote) {
    throw new Error(
      "A resolution note is required to preserve the discrepancy history"
    );
  }

  if (data.receivedQuantity !== undefined) {
    item.receivedQuantity = data.receivedQuantity;
  }

  item.verificationNote = appendHistory(
    item.verificationNote,
    `Resolution recorded: ${resolutionNote}`
  );

  item.verificationStatus = "PENDING";

  refreshReceiptStatus(receipt);

  await receipt.save();

  return {
    receipt,
    item,
  };
};

// Reopen a verified item for review while preserving its verification history.
const reopenVerifiedItem = async (receiptId, itemId, data = {}) => {
  const receipt = await getReceiptOrThrow(receiptId);

  if (receipt.status !== "VERIFIED") {
    throw new Error(
      "Only VERIFIED receipts can be reopened for correction"
    );
  }

  if (!isValidId(itemId)) {
    throw new Error("Invalid stock receipt item ID");
  }

  const item = receipt.items.id(itemId);

  if (!item) {
    throw new Error("Stock receipt item not found");
  }

  if (item.verificationStatus !== "VERIFIED") {
    throw new Error("Only VERIFIED items can be reopened for correction");
  }

  const correctionNote =
    typeof data.correctionNote === "string"
      ? data.correctionNote.trim()
      : "";

  if (!correctionNote) {
    throw new Error("A correction note is required");
  }

  if (data.receivedQuantity !== undefined) {
    if (
      data.receivedQuantity === null ||
      data.receivedQuantity === "" ||
      !Number.isFinite(Number(data.receivedQuantity)) ||
      Number(data.receivedQuantity) < 0
    ) {
      throw new Error(
        "Received quantity must be a valid non-negative number"
      );
    }

    item.receivedQuantity = Number(data.receivedQuantity);
  }

  item.verificationNote = appendHistory(
    item.verificationNote,
    `Reopened for review: ${correctionNote}`
  );
  item.verificationStatus = "PENDING";

  receipt.status = "PENDING";
  receipt.verifiedAt = null;
  receipt.verifiedBy = null;

  await receipt.save();

  return { receipt, item };
};

// List receipts with optional filters.
const getStockReceipts = async (filters = {}) => {
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.supplierId) {
    if (!isValidId(filters.supplierId)) {
      throw new Error("Invalid supplier ID");
    }

    query.supplierId = filters.supplierId;
  }

  if (filters.invoiceNumber) {
    query.invoiceNumber = {
      $regex: escapeRegex(
        String(filters.invoiceNumber).trim()
      ),
      $options: "i",
    };
  }

  return StockReceipt.find(query)
    .populate("supplierId", "name phone")
    .sort({
      receivedDate: -1,
      createdAt: -1,
    });
};

// Get one receipt by ID.
const getStockReceiptById = async (receiptId) => {
  const receipt = await getReceiptOrThrow(receiptId);

  await receipt.populate("supplierId", "name phone");

  return receipt;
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
