const express = require("express");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();

router.get("/attention", dashboardController.getAttention);

module.exports = router;