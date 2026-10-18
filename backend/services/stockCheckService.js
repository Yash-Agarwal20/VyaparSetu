const mongoose = require("mongoose");
const StockCheck = require("../models/StockCheck");
const Product = require("../models/Product");
const Season = require("../models/Season");

const STOCK_PURPOSES = ["CURRENT_SEASON", "CARRY_OVER"];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseDate = (value, fieldName) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }

  return date;
};

const populateStockCheck = (query) =>
  query
    .populate("productId", "name category brand crop variety")
    .populate(
      "seasonId",
      "name crops startDate endDate isActive"
    );

const createStockCheck = async (data = {}) => {
  const description =
    typeof data.description === "string" ? data.description.trim() : "";
  const unit = typeof data.unit === "string" ? data.unit.trim() : "";

  if (!description) {
    throw new Error("Stock description is required");
  }

  if (!unit) {
    throw new Error("Stock unit is required");
  }

  if (
    data.quantity === undefined ||
    data.quantity === null ||
    data.quantity === "" ||
    !Number.isFinite(Number(data.quantity)) ||
    Number(data.quantity) < 0
  ) {
    throw new Error("Stock quantity must be a valid non-negative number");
  }

  if (!STOCK_PURPOSES.includes(data.stockPurpose)) {
    throw new Error(
      "Stock purpose must be CURRENT_SEASON or CARRY_OVER"
    );
  }

  let productId = null;

  if (data.productId !== undefined && data.productId !== null && data.productId !== "") {
    if (!isValidId(data.productId)) {
      throw new Error("Invalid product ID");
    }

    const product = await Product.findById(data.productId);

    if (!product) {
      throw new Error("Product not found");
    }

    productId = product._id;
  }

    let seasonId = null;

  if (
    data.seasonId !== undefined &&
    data.seasonId !== null &&
    data.seasonId !== ""
  ) {
    if (!isValidId(data.seasonId)) {
      throw new Error("Invalid season ID");
    }

    const season = await Season.findById(data.seasonId);

    if (!season) {
      throw new Error("Season not found");
    }

    if (!season.isActive) {
      throw new Error("Cannot record a stock check for an inactive season");
    }

    seasonId = season._id;
  }

  const checkedAt =
    data.checkedAt === undefined || data.checkedAt === null || data.checkedAt === ""
      ? new Date()
      : parseDate(data.checkedAt, "Checked date");

  const stockCheck = await StockCheck.create({
    productId,
    description,
    variety:
      typeof data.variety === "string" ? data.variety.trim() : "",
    quantity: Number(data.quantity),
    unit,
    seasonId,
    stockPurpose: data.stockPurpose,
    checkedAt,
    note: typeof data.note === "string" ? data.note.trim() : "",
  });

    await stockCheck.populate([
    {
      path: "productId",
      select: "name category brand crop variety",
    },
    {
      path: "seasonId",
      select: "name crops startDate endDate isActive",
    },
  ]);

  return stockCheck;
};

const updateStockCheck = async (stockCheckId, data = {}) => {
  if (!isValidId(stockCheckId)) {
    throw new Error("Invalid stock check ID");
  }

  const stockCheck = await StockCheck.findById(stockCheckId);

  if (!stockCheck) {
    throw new Error("Stock check not found");
  }

  if (data.productId !== undefined) {
    if (data.productId === null || data.productId === "") {
      stockCheck.productId = null;
    } else {
      if (!isValidId(data.productId)) {
        throw new Error("Invalid product ID");
      }

      const product = await Product.findById(data.productId);
      if (!product) {
        throw new Error("Product not found");
      }

      stockCheck.productId = product._id;
    }
  }

  if (data.description !== undefined) {
    if (typeof data.description !== "string" || !data.description.trim()) {
      throw new Error("Stock description is required");
    }
    stockCheck.description = data.description.trim();
  }

  if (data.variety !== undefined) {
    stockCheck.variety =
      typeof data.variety === "string" ? data.variety.trim() : "";
  }

  if (data.quantity !== undefined) {
    if (
      data.quantity === null ||
      data.quantity === "" ||
      !Number.isFinite(Number(data.quantity)) ||
      Number(data.quantity) < 0
    ) {
      throw new Error("Stock quantity must be a valid non-negative number");
    }
    stockCheck.quantity = Number(data.quantity);
  }

  if (data.unit !== undefined) {
    if (typeof data.unit !== "string" || !data.unit.trim()) {
      throw new Error("Stock unit is required");
    }
    stockCheck.unit = data.unit.trim();
  }

  if (data.seasonId !== undefined) {
    if (data.seasonId === null || data.seasonId === "") {
      stockCheck.seasonId = null;
    } else {
      if (!isValidId(data.seasonId)) {
        throw new Error("Invalid season ID");
      }

      const season = await Season.findById(data.seasonId);
      if (!season) {
        throw new Error("Season not found");
      }
      if (!season.isActive) {
        throw new Error("Cannot record a stock check for an inactive season");
      }

      stockCheck.seasonId = season._id;
    }
  }

  if (data.stockPurpose !== undefined) {
    if (!STOCK_PURPOSES.includes(data.stockPurpose)) {
      throw new Error("Stock purpose must be CURRENT_SEASON or CARRY_OVER");
    }
    stockCheck.stockPurpose = data.stockPurpose;
  }

  if (data.checkedAt !== undefined) {
    stockCheck.checkedAt = parseDate(data.checkedAt, "Checked date");
  }

  if (data.note !== undefined) {
    stockCheck.note = typeof data.note === "string" ? data.note.trim() : "";
  }

  await stockCheck.save();
  await stockCheck.populate([
    { path: "productId", select: "name category brand crop variety" },
    { path: "seasonId", select: "name crops startDate endDate isActive" },
  ]);

  return stockCheck;
};

const getStockChecks = async (filters = {}) => {
  const query = {};

  if (filters.productId) {
    if (!isValidId(filters.productId)) {
      throw new Error("Invalid product ID");
    }

    query.productId = filters.productId;
  }

  if (filters.seasonId) {
    if (!isValidId(filters.seasonId)) {
      throw new Error("Invalid season ID");
    }

    query.seasonId = filters.seasonId;
  }

  if (filters.stockPurpose) {
    if (!STOCK_PURPOSES.includes(filters.stockPurpose)) {
      throw new Error(
        "Stock purpose must be CURRENT_SEASON or CARRY_OVER"
      );
    }

    query.stockPurpose = filters.stockPurpose;
  }

  const checkedAt = {};

  if (filters.from) {
    checkedAt.$gte = parseDate(filters.from, "From date");
  }

  if (filters.to) {
    checkedAt.$lte = parseDate(filters.to, "To date");
  }

  if (
    checkedAt.$gte &&
    checkedAt.$lte &&
    checkedAt.$gte > checkedAt.$lte
  ) {
    throw new Error("From date must be earlier than or equal to To date");
  }

  if (Object.keys(checkedAt).length > 0) {
    query.checkedAt = checkedAt;
  }

  return populateStockCheck(StockCheck.find(query)).sort({
    checkedAt: -1,
    createdAt: -1,
  });
};

const getStockCheckById = async (stockCheckId) => {
  if (!isValidId(stockCheckId)) {
    throw new Error("Invalid stock check ID");
  }

  const stockCheck = await populateStockCheck(
    StockCheck.findById(stockCheckId)
  );

  if (!stockCheck) {
    throw new Error("Stock check not found");
  }

  return stockCheck;
};

module.exports = {
  createStockCheck,
  getStockChecks,
  getStockCheckById,
  updateStockCheck,
};