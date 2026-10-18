const express = require("express");

const {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  activateSupplier,
  deactivateSupplier,
} = require("../controllers/supplierController");

const router = express.Router();

router.post("/", createSupplier);

router.get("/", getSuppliers);

router.get("/:id", getSupplierById);

router.put("/:id", updateSupplier);

router.patch("/:id/activate", activateSupplier);

router.patch("/:id/deactivate", deactivateSupplier);

module.exports = router;