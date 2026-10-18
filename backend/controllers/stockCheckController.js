const stockCheckService = require("../services/stockCheckService");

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
    message.includes("must be a valid") ||
    message.includes("cannot be negative") ||
    message.includes("must be earlier")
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

// POST /api/stock-checks
const createStockCheck = async (req, res) => {
  try {
    const stockCheck = await stockCheckService.createStockCheck(req.body);

    return res.status(201).json({
      success: true,
      message: "Stock check recorded successfully",
      stockCheck,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const updateStockCheck = async (req, res) => {
  try {
    const stockCheck = await stockCheckService.updateStockCheck(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Stock check updated successfully",
      stockCheck,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/stock-checks
const getStockChecks = async (req, res) => {
  try {
    const stockChecks = await stockCheckService.getStockChecks(req.query);

    return res.status(200).json({
      success: true,
      count: stockChecks.length,
      stockChecks,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/stock-checks/:id
const getStockCheckById = async (req, res) => {
  try {
    const stockCheck = await stockCheckService.getStockCheckById(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      stockCheck,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  createStockCheck,
  getStockChecks,
  getStockCheckById,
  updateStockCheck,
};