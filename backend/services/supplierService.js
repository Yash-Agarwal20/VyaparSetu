const Supplier = require("../models/Supplier");

// Create supplier
const createSupplier = async (supplierData) => {
  const { name, phone, address, notes, supplierCategories = [] } = supplierData;

  const supplier = await Supplier.create({
    name,
    phone,
    address,
    notes,
    supplierCategories,
  });

  return supplier;
};

// Get all suppliers
const getSuppliers = async (includeInactive = false) => {
  const filter = {};

  if (!includeInactive) {
    filter.isActive = true;
  }

  const suppliers = await Supplier.find(filter).sort({ name: 1 });

  return suppliers;
};

// Get supplier by ID
const getSupplierById = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId);

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  return supplier;
};

// Update supplier
const updateSupplier = async (supplierId, supplierData) => {
  const { name, phone, address, notes, supplierCategories } = supplierData;

  const supplier = await Supplier.findById(supplierId);

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  if (name !== undefined) {
    supplier.name = name;
  }

  if (phone !== undefined) {
    supplier.phone = phone;
  }

  if (address !== undefined) {
    supplier.address = address;
  }

  if (notes !== undefined) {
    supplier.notes = notes;
  }
  if (supplierCategories !== undefined) {
    supplier.supplierCategories = supplierCategories;
  }

  await supplier.save();

  return supplier;
};

// Activate supplier
const activateSupplier = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId);

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  supplier.isActive = true;

  await supplier.save();

  return supplier;
};

// Deactivate supplier
const deactivateSupplier = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId);

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  supplier.isActive = false;

  await supplier.save();

  return supplier;
};

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  activateSupplier,
  deactivateSupplier,
};      