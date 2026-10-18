const mongoose = require("mongoose");
const Season = require("../models/Season");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseDate = (value, fieldName) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }

  return date;
};

const normalizeCrops = (crops) => {
  if (crops === undefined) {
    return undefined;
  }

  if (!Array.isArray(crops)) {
    throw new Error("Crops must be an array of crop names");
  }

  const normalized = crops.map((crop) => {
    if (typeof crop !== "string") {
      throw new Error("Each crop name must be a string");
    }

    return crop.trim();
  }).filter(Boolean);

  return [...new Map(
    normalized.map((crop) => [crop.toLowerCase(), crop])
  ).values()];
};

const validateReminderDays = (value, fieldName) => {
  const days = Number(value);

  if (
    value === null ||
    value === "" ||
    !Number.isInteger(days) ||
    days < 0
  ) {
    throw new Error(`${fieldName} must be a non-negative whole number`);
  }

  return days;
};

const validateDateRange = (startDate, endDate) => {
  if (endDate < startDate) {
    throw new Error("Season end date must be on or after its start date");
  }
};

const createSeason = async (data = {}) => {
  const name = typeof data.name === "string" ? data.name.trim() : "";

  if (!name) {
    throw new Error("Season name is required");
  }

  const startDate = parseDate(data.startDate, "Start date");
  const endDate = parseDate(data.endDate, "End date");

  validateDateRange(startDate, endDate);

  const season = await Season.create({
    name,
    crops: normalizeCrops(data.crops) || [],
    startDate,
    endDate,
    startReminderDaysBefore:
      data.startReminderDaysBefore === undefined
        ? 30
        : validateReminderDays(
            data.startReminderDaysBefore,
            "Start reminder days"
          ),
    endReminderDaysBefore:
      data.endReminderDaysBefore === undefined
        ? 30
        : validateReminderDays(
            data.endReminderDaysBefore,
            "End reminder days"
          ),
    isActive: data.isActive === undefined ? true : data.isActive,
    notes: typeof data.notes === "string" ? data.notes.trim() : "",
  });

  return season;
};

const getSeasons = async (filters = {}) => {
  const query = {};

  if (filters.includeInactive !== "true") {
    query.isActive = true;
  }

  if (filters.crop) {
    query.crops = {
      $regex: `^${String(filters.crop).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      $options: "i",
    };
  }

  return Season.find(query).sort({ startDate: 1, name: 1 });
};

const getSeasonById = async (seasonId) => {
  if (!isValidId(seasonId)) {
    throw new Error("Invalid season ID");
  }

  const season = await Season.findById(seasonId);

  if (!season) {
    throw new Error("Season not found");
  }

  return season;
};

const updateSeason = async (seasonId, updates = {}) => {
  const season = await getSeasonById(seasonId);

  if (updates.name !== undefined) {
    if (typeof updates.name !== "string" || !updates.name.trim()) {
      throw new Error("Season name is required");
    }
    season.name = updates.name.trim();
  }

  if (updates.crops !== undefined) {
    season.crops = normalizeCrops(updates.crops);
  }

  if (updates.startDate !== undefined) {
    season.startDate = parseDate(updates.startDate, "Start date");
  }

  if (updates.endDate !== undefined) {
    season.endDate = parseDate(updates.endDate, "End date");
  }

  validateDateRange(season.startDate, season.endDate);

  if (updates.startReminderDaysBefore !== undefined) {
    season.startReminderDaysBefore = validateReminderDays(
      updates.startReminderDaysBefore,
      "Start reminder days"
    );
  }

  if (updates.endReminderDaysBefore !== undefined) {
    season.endReminderDaysBefore = validateReminderDays(
      updates.endReminderDaysBefore,
      "End reminder days"
    );
  }

  if (updates.isActive !== undefined) {
    if (typeof updates.isActive !== "boolean") {
      throw new Error("isActive must be true or false");
    }
    season.isActive = updates.isActive;
  }

  if (updates.notes !== undefined) {
    if (typeof updates.notes !== "string") {
      throw new Error("Notes must be a string");
    }
    season.notes = updates.notes.trim();
  }

  await season.save();

  return season;
};

const activateSeason = async (seasonId) => {
  const season = await getSeasonById(seasonId);
  season.isActive = true;
  await season.save();
  return season;
};

const deactivateSeason = async (seasonId) => {
  const season = await getSeasonById(seasonId);
  season.isActive = false;
  await season.save();
  return season;
};

module.exports = {
  createSeason,
  getSeasons,
  getSeasonById,
  updateSeason,
  activateSeason,
  deactivateSeason,
};