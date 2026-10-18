const express = require("express");

const {
  calculateSalaryController,
  createSalarySettlement,
  getSalarySettlements,
  getSalarySettlementById,
  confirmSalarySettlement,
  paySalarySettlement,
  deleteDraftSalarySettlement,
} = require("../controllers/salaryController");

const router = express.Router();

// ==================================================
// SALARY CALCULATION
// ==================================================

router.post(
  "/calculate",
  calculateSalaryController
);

// ==================================================
// SALARY SETTLEMENTS
// ==================================================

// Create settlement
router.post(
  "/settlements",
  createSalarySettlement
);

// Get all settlements
router.get(
  "/settlements",
  getSalarySettlements
);

// Get one settlement
router.get(
  "/settlements/:id",
  getSalarySettlementById
);

// Confirm salary settlement
router.post(
  "/settlements/:id/confirm",
  confirmSalarySettlement
);

// Mark salary settlement as paid
router.post(
  "/settlements/:id/pay",
  paySalarySettlement
);

router.delete(
  "/settlements/:id",
  deleteDraftSalarySettlement
);

module.exports = router;