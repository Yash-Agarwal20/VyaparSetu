const express = require("express");

const {
  createCustomer,
  getCustomers,
  getCustomerById,
  addCredit,
  addPayment,
  getCustomerTransactions,
  updateCustomer,
  activateCustomer,
  deactivateCustomer,
} = require("../controllers/customerController");

const router = express.Router();

router.post("/", createCustomer);
router.get("/", getCustomers);
router.get("/:id", getCustomerById);
router.post("/:id/credit", addCredit);
router.post("/:id/payment", addPayment);
router.get("/:id/transactions", getCustomerTransactions);
router.patch("/:id", updateCustomer);
router.patch("/:id/activate", activateCustomer);
router.patch("/:id/deactivate", deactivateCustomer);

module.exports = router;