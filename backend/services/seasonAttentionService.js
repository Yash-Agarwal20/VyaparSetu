const Season = require("../models/Season");
const StockCheck = require("../models/StockCheck");

const DAY_MS = 24 * 60 * 60 * 1000;

const parseAsOfDate = (value) => {
  if (value === undefined || value === "") {
    return new Date();
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("As of date must be a valid date");
  }

  return date;
};

const utcDayNumber = (date) =>
  Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );

const daysBetween = (laterDate, earlierDate) =>
  Math.round(
    (utcDayNumber(laterDate) - utcDayNumber(earlierDate)) / DAY_MS
  );

const getLatestPositiveChecks = async (seasonId, stockPurpose, asOf) => {
  const checks = await StockCheck.find({
    seasonId,
    stockPurpose,
    checkedAt: { $lte: asOf },
  })
    .populate("productId", "name category brand crop variety")
    .sort({ checkedAt: -1, createdAt: -1 });

  const latestByItem = new Map();

  for (const check of checks) {
    const productId = check.productId?._id
      ? String(check.productId._id)
      : "";

    const identity = productId
      ? `${productId}|${String(check.unit).toLowerCase()}`
      : [
          String(check.description || "").trim().toLowerCase(),
          String(check.variety || "").trim().toLowerCase(),
          String(check.unit || "").trim().toLowerCase(),
        ].join("|");

    if (!latestByItem.has(identity)) {
      latestByItem.set(identity, check);
    }
  }

  return [...latestByItem.values()].filter(
    (check) => Number(check.quantity) > 0
  );
};

const getSeasonAlerts = async (options = {}) => {
  const asOf = parseAsOfDate(options.asOf);
  const seasons = await Season.find({ isActive: true }).sort({
    startDate: 1,
  });

  const alerts = [];

  for (const season of seasons) {
    const seasonInfo = {
      _id: season._id,
      name: season.name,
      crops: season.crops,
      startDate: season.startDate,
      endDate: season.endDate,
    };

    const daysUntilStart = daysBetween(season.startDate, asOf);

    if (
      daysUntilStart >= 0 &&
      daysUntilStart <= season.startReminderDaysBefore
    ) {
      const carryOverStock = await getLatestPositiveChecks(
        season._id,
        "CARRY_OVER",
        asOf
      );

      alerts.push({
        type: "SEASON_STARTING",
        priority: "LOW",
        season: seasonInfo,
        daysUntilStart,
        message:
          daysUntilStart === 0
            ? `${season.name} starts today`
            : `${season.name} starts in ${daysUntilStart} day(s)`,
        carryOverStock,
      });
    }

    const daysUntilEnd = daysBetween(season.endDate, asOf);

    if (daysUntilEnd <= season.endReminderDaysBefore) {
      const remainingStock = await getLatestPositiveChecks(
        season._id,
        "CURRENT_SEASON",
        asOf
      );

      if (remainingStock.length > 0) {
        alerts.push({
          type: "SEASON_ENDING",
          priority: "LOW",
          season: seasonInfo,
          daysUntilEnd,
          message:
            daysUntilEnd < 0
              ? `${season.name} ended ${Math.abs(daysUntilEnd)} day(s) ago; review its remaining stock`
              : daysUntilEnd === 0
                ? `${season.name} ends today; review its remaining stock`
                : `${season.name} ends in ${daysUntilEnd} day(s); review its remaining stock`,
          remainingStock,
        });
      }
    }
  }

  return { asOf, alerts };
};

module.exports = {
  getSeasonAlerts,
};