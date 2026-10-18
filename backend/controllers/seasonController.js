const seasonService = require("../services/seasonService");
const seasonAttentionService = require("../services/seasonAttentionService");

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
    message.includes("cannot be")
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

// POST /api/seasons
const createSeason = async (req, res) => {
  try {
    const season = await seasonService.createSeason(req.body);

    return res.status(201).json({
      success: true,
      message: "Season created successfully",
      season,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/seasons
const getSeasons = async (req, res) => {
  try {
    const seasons = await seasonService.getSeasons(req.query);

    return res.status(200).json({
      success: true,
      count: seasons.length,
      seasons,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/seasons/:id
const getSeasonById = async (req, res) => {
  try {
    const season = await seasonService.getSeasonById(req.params.id);

    return res.status(200).json({
      success: true,
      season,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PUT /api/seasons/:id
const updateSeason = async (req, res) => {
  try {
    const season = await seasonService.updateSeason(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Season updated successfully",
      season,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const activateSeason = async (req, res) => {
  try {
    const season = await seasonService.activateSeason(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Season activated successfully",
      season,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const deactivateSeason = async (req, res) => {
  try {
    const season = await seasonService.deactivateSeason(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Season deactivated successfully",
      season,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/seasons/alerts
const getSeasonAlerts = async (req, res) => {
  try {
    const result = await seasonAttentionService.getSeasonAlerts({
      asOf: req.query.asOf,
    });

    return res.status(200).json({
      success: true,
      asOf: result.asOf,
      count: result.alerts.length,
      alerts: result.alerts,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  createSeason,
  getSeasons,
  getSeasonById,
  updateSeason,
  activateSeason,
  deactivateSeason,
  getSeasonAlerts,
};