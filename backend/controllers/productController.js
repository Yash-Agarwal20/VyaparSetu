const productService = require("../services/productService");

const getErrorStatus = (error) => {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return 400;
  }

  const message = error.message || "";

  if (message.includes("not found")) {
    return 404;
  }

  if (
    message.startsWith("Invalid ") ||
    message.includes("required") ||
    message.includes("must be") ||
    message.includes("must include")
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

// POST /api/products
const createProduct = async (req, res) => {
  try {
    const product = await productService.createProduct(req.body);

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/products
const getProducts = async (req, res) => {
  try {
    const products = await productService.getProducts(req.query);

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/products/:id
const getProductById = async (req, res) => {
  try {
    const product = await productService.getProductById(req.params.id);

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PUT /api/products/:id
const updateProduct = async (req, res) => {
  try {
    const product = await productService.updateProduct(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const activateProduct = async (req, res) => {
  try {
    const product = await productService.activateProduct(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Product activated successfully",
      product,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const deactivateProduct = async (req, res) => {
  try {
    const product = await productService.deactivateProduct(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Product deactivated successfully",
      product,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  activateProduct,
  deactivateProduct,
};