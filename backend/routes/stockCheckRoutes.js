const express = require("express");
const stockCheckController = require("../controllers/stockCheckController");

const router = express.Router();

router.post("/", stockCheckController.createStockCheck);
router.get("/", stockCheckController.getStockChecks);
router.patch("/:id", stockCheckController.updateStockCheck);
router.get("/:id", stockCheckController.getStockCheckById);

module.exports = router;