const mongoose = require("mongoose");
const Product = require("../models/Product");

const CATEGORIES = ["SEED", "PESTICIDE", "OTHER"];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizePackaging = (packaging) => {
  if (packaging === undefined) {
    return undefined;
  }

  if (!Array.isArray(packaging)) {
    throw new Error("Packaging must be an array of strings");
  }

  return packaging.map((item) => {
    if (typeof item !== "string") {
      throw new Error("Each packaging value must be a string");
    }

    return item.trim();
  }).filter(Boolean);
};

const validateSowingSeason = (sowingSeason) => {
  if (sowingSeason === undefined) {
    return undefined;
  }

  if (!sowingSeason || typeof sowingSeason !== "object") {
    throw new Error("Sowing season must include startMonth and endMonth");
  }

  const normalized = {};

  for (const field of ["startMonth", "endMonth"]) {
    const value = sowingSeason[field];

    if (value === undefined || value === null || value === "") {
      normalized[field] = null;
      continue;
    }

    const month = Number(value);

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error(`${field} must be a month from 1 to 12`);
    }

    normalized[field] = month;
  }

  return normalized;
};

const validateProductInput = (data, { creating = false } = {}) => {
  const normalized = {};

  if (data.name !== undefined) {
    if (typeof data.name !== "string" || !data.name.trim()) {
      throw new Error("Product name is required");
    }
    normalized.name = data.name.trim();
  } else if (creating) {
    throw new Error("Product name is required");
  }

  if (data.category !== undefined) {
    if (!CATEGORIES.includes(data.category)) {
      throw new Error("Category must be SEED, PESTICIDE, or OTHER");
    }
    normalized.category = data.category;
  } else if (creating) {
    throw new Error("Product category is required");
  }

  for (const field of [
    "brand",
    "crop",
    "variety",
    "formulation",
    "notes",
  ]) {
    if (data[field] !== undefined) {
      if (typeof data[field] !== "string") {
        throw new Error(`${field} must be a string`);
      }
      normalized[field] = data[field].trim();
    }
  }

  if (data.packaging !== undefined) {
    normalized.packaging = normalizePackaging(data.packaging);
  }

  if (data.sowingSeason !== undefined) {
    normalized.sowingSeason = validateSowingSeason(data.sowingSeason);
  }

  if (data.isActive !== undefined) {
    if (typeof data.isActive !== "boolean") {
      throw new Error("isActive must be true or false");
    }
    normalized.isActive = data.isActive;
  }

  return normalized;
};

const createProduct = async (data = {}) => {
  const productData = validateProductInput(data, { creating: true });
  const product = await Product.create(productData);
  return product;
};

const getProducts = async (filters = {}) => {
  const query = {};

  if (filters.includeInactive !== "true") {
    query.isActive = true;
  }

  if (filters.category) {
    if (!CATEGORIES.includes(filters.category)) {
      throw new Error("Category must be SEED, PESTICIDE, or OTHER");
    }
    query.category = filters.category;
  }

  if (filters.q) {
    const search = escapeRegex(String(filters.q).trim());

    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { brand: { $regex: search, $options: "i" } },
      { crop: { $regex: search, $options: "i" } },
      { variety: { $regex: search, $options: "i" } },
      { formulation: { $regex: search, $options: "i" } },
    ];
  }

  return Product.find(query).sort({ name: 1 });
};

const getProductById = async (productId) => {
  if (!isValidId(productId)) {
    throw new Error("Invalid product ID");
  }

  const product = await Product.findById(productId);

  if (!product) {
    throw new Error("Product not found");
  }

  return product;
};

const updateProduct = async (productId, updates = {}) => {
  const product = await getProductById(productId);
  const productData = validateProductInput(updates);

  Object.assign(product, productData);
  await product.save();

  return product;
};

const activateProduct = async (productId) => {
  const product = await getProductById(productId);
  product.isActive = true;
  await product.save();
  return product;
};

const deactivateProduct = async (productId) => {
  const product = await getProductById(productId);
  product.isActive = false;
  await product.save();
  return product;
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  activateProduct,
  deactivateProduct,
};