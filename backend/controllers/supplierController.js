const supplierService = require("../services/supplierService");

// Create supplier
const createSupplier = async (req, res) => {
  try {
    const supplier = await supplierService.createSupplier(req.body);

    res.status(201).json({
      success: true,
      message: "Supplier created successfully",
      supplier,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all suppliers
const getSuppliers = async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === "true";

    const suppliers = await supplierService.getSuppliers(includeInactive);

    res.status(200).json({
      success: true,
      count: suppliers.length,
      suppliers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get supplier by ID
const getSupplierById = async (req, res) => {
  try {
    const supplier = await supplierService.getSupplierById(req.params.id);

    res.status(200).json({
      success: true,
      supplier,
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

// Update supplier
const updateSupplier = async (req, res) => {
  try {
    const supplier = await supplierService.updateSupplier(
      req.params.id,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Supplier updated successfully",
      supplier,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Activate supplier
const activateSupplier = async (req, res) => {
  try {
    const supplier = await supplierService.activateSupplier(req.params.id);

    res.status(200).json({
      success: true,
      message: "Supplier activated successfully",
      supplier,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Deactivate supplier
const deactivateSupplier = async (req, res) => {
  try {
    const supplier = await supplierService.deactivateSupplier(req.params.id);

    res.status(200).json({
      success: true,
      message: "Supplier deactivated successfully",
      supplier,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  activateSupplier,
  deactivateSupplier,
};