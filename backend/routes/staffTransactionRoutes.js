const express = require("express");

const {
  createStaffTransaction,
  getStaffTransactions,
  updateStaffTransaction,
  deleteStaffTransaction,
} = require("../controllers/staffTransactionController");

const router = express.Router();

router.post("/", createStaffTransaction);
router.get("/", getStaffTransactions);
router.patch("/:id", updateStaffTransaction);
router.delete("/:id", deleteStaffTransaction);

module.exports = router;