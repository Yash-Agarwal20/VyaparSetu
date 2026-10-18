const mongoose = require("mongoose");

const seasonSchema = new mongoose.Schema(
  {
    // Example: Kharif 2026
    name: {
      type: String,
      required: [true, "Season name is required"],
      trim: true,
    },

    // Empty means this season can apply to any crop.
    crops: {
      type: [String],
      default: [],
      set: (crops) =>
        Array.isArray(crops)
          ? crops.map((crop) => crop.trim()).filter(Boolean)
          : crops,
    },

    startDate: {
      type: Date,
      required: [true, "Season start date is required"],
    },

    endDate: {
      type: Date,
      required: [true, "Season end date is required"],
      validate: {
        validator(value) {
          return !this.startDate || value >= this.startDate;
        },
        message: "Season end date must be on or after its start date",
      },
    },

    // Configure how early the seasonal attention reminder should appear.
    startReminderDaysBefore: {
      type: Number,
      min: [0, "Reminder days cannot be negative"],
      default: 30,
    },

    endReminderDaysBefore: {
      type: Number,
      min: [0, "Reminder days cannot be negative"],
      default: 30,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

seasonSchema.index({ isActive: 1, startDate: 1 });
seasonSchema.index({ isActive: 1, endDate: 1 });
seasonSchema.index({ crops: 1, isActive: 1 });

module.exports = mongoose.model("Season", seasonSchema);