const express = require("express");
const seasonController = require("../controllers/seasonController");

const router = express.Router();

router.post("/", seasonController.createSeason);
router.get("/", seasonController.getSeasons);
router.get("/alerts", seasonController.getSeasonAlerts);
router.get("/:id", seasonController.getSeasonById);
router.put("/:id", seasonController.updateSeason);
router.patch("/:id/activate", seasonController.activateSeason);
router.patch("/:id/deactivate", seasonController.deactivateSeason);

module.exports = router;