const attentionService = require("../services/attentionService");

const getErrorStatus = (error) => {
  const message = error.message || "";

  if (
    message.includes("must be a valid") ||
    message.includes("must be a non-negative")
  ) {
    return 400;
  }

  return 500;
};

const getAttention = async (req, res) => {
  try {
    const result = await attentionService.getAttention({
      asOf: req.query.asOf,
      creditOverdueDays: req.query.creditOverdueDays,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    const statusCode = getErrorStatus(error);

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 500
          ? "An internal server error occurred"
          : error.message,
    });
  }
};

module.exports = {
  getAttention,
};