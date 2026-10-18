const express = require("express");
const reportController = require("../controllers/reportController");

const router = express.Router();

router.get("/salary", reportController.getSalaryReport);
router.get("/udhaar", reportController.getUdhaarReport);
router.get("/stock", reportController.getStockReport);

module.exports = router;