const reportService = require("../services/reportService");

const getErrorStatus = (error) => {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return 400;
  }

  const message = error.message || "";

  if (
    message.startsWith("Invalid ") ||
    message.includes("must be earlier") ||
    message.includes("must be a valid")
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

// GET /api/reports/salary
const getSalaryReport = async (req, res) => {
  try {
    const report = await reportService.getSalaryReport(req.query);

    return res.status(200).json({
      success: true,
      ...report,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/reports/udhaar
const getUdhaarReport = async (req, res) => {
  try {
    const report = await reportService.getUdhaarReport(req.query);

    return res.status(200).json({
      success: true,
      ...report,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/reports/stock
const getStockReport = async (req, res) => {
  try {
    const report = await reportService.getStockReport(req.query);

    return res.status(200).json({
      success: true,
      ...report,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getSalaryReport,
  getUdhaarReport,
  getStockReport,
};