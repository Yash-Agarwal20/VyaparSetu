const Customer = require("../models/Customer");
const CustomerTransaction = require("../models/CustomerTransaction");

/*
  Calculate the total amount of goods in a CREDIT transaction.
*/
const calculateCreditAmount = (goods) => {
  return goods.reduce((total, item) => {
    return total + item.amount;
  }, 0);
};

/*
  Create a new customer.
*/
const createCustomer = async (customerData) => {
  const {
    name,
    phone,
    address,
    notes,
    customerType,
  } = customerData;

  if (!name || !name.trim()) {
    throw new Error("Customer name is required");
  }

  const customer = await Customer.create({
    name: name.trim(),
    phone: phone || "",
    address: address || "",
    notes: notes || "",
    customerType: customerType || "RETAIL",
  });

  return customer;
};

/*
  Get customers with optional filters.
*/
const getCustomers = async (filters = {}) => {
  const query = {};

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  if (filters.customerType) {
    query.customerType = filters.customerType;
  }

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: "i" } },
      { phone: { $regex: filters.search, $options: "i" } },
    ];
  }

  const customers = await Customer.find(query).sort({
    outstanding: -1,
    name: 1,
  });

  return customers;
};

/*
  Get a single customer.
*/
const getCustomerById = async (customerId) => {
  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  return customer;
};

/*
  Record a CREDIT transaction.
  Existing customer surplus is used first.
*/
const addCredit = async (customerId, transactionData) => {
  const { goods, date, note } = transactionData;

  if (!goods || goods.length === 0) {
    throw new Error("At least one good is required");
  }

  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  if (!customer.isActive) {
    throw new Error("Cannot add credit for an inactive customer");
  }

  const creditAmount = calculateCreditAmount(goods);

  if (creditAmount <= 0) {
    throw new Error("Credit amount must be greater than 0");
  }

  /*
    Use existing surplus before creating new outstanding.
  */
  const surplusUsed = Math.min(
    customer.surplusAmount,
    creditAmount
  );

  const remainingCredit = creditAmount - surplusUsed;

  customer.surplusAmount -= surplusUsed;
  customer.outstanding += remainingCredit;

  const transaction = await CustomerTransaction.create({
    customerId,
    type: "CREDIT",
    date: date || new Date(),
    goods,
    note: note || "",
  });

  customer.lastCreditDate = transaction.date;

  await customer.save();

  return {
    transaction,
    customer,
    creditAmount,
    surplusUsed,
    remainingCredit,
  };
};

/*
  Record a PAYMENT transaction.
*/
const addPayment = async (customerId, transactionData) => {
  const {
    amount,
    date,
    note,
    allowSurplus = false,
  } = transactionData;

  if (amount === undefined || amount === null) {
    throw new Error("Payment amount is required");
  }

  if (amount <= 0) {
    throw new Error("Payment amount must be greater than 0");
  }

  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  if (!customer.isActive) {
    throw new Error("Cannot record payment for an inactive customer");
  }

  /*
    Normal payment.
  */
  if (amount <= customer.outstanding) {
    const transaction = await CustomerTransaction.create({
      customerId,
      type: "PAYMENT",
      date: date || new Date(),
      amount,
      appliedToOutstanding: amount,
      surplusAmount: 0,
      note: note || "",
    });

    customer.outstanding -= amount;
    customer.lastPaymentDate = transaction.date;

    await customer.save();

    return {
      transaction,
      customer,
      paymentAmount: amount,
      appliedToOutstanding: amount,
      surplusAmount: 0,
      requiresSurplusConfirmation: false,
    };
  }

  /*
    Payment is greater than outstanding.
  */
  const excessAmount = amount - customer.outstanding;

  /*
    Retail customers cannot have surplus payments.
  */
  if (customer.customerType === "RETAIL") {
    throw new Error(
      `Payment exceeds outstanding by ₹${excessAmount}. ` +
        `Retail customers cannot have surplus payments.`
    );
  }

  /*
    Wholesale customer:
    Ask for explicit confirmation before recording surplus.
  */
  if (!allowSurplus) {
    return {
      requiresSurplusConfirmation: true,
      paymentAmount: amount,
      outstanding: customer.outstanding,
      excessAmount,
      message:
        `Payment exceeds outstanding by ₹${excessAmount}. ` +
        `Do you want to add the excess as customer surplus?`,
    };
  }

  /*
    Wholesale customer confirmed the surplus.
  */
  const appliedToOutstanding = customer.outstanding;

  const transaction = await CustomerTransaction.create({
    customerId,
    type: "PAYMENT",
    date: date || new Date(),
    amount,
    appliedToOutstanding,
    surplusAmount: excessAmount,
    note: note || "",
  });

  customer.outstanding = 0;
  customer.surplusAmount += excessAmount;
  customer.lastPaymentDate = transaction.date;

  await customer.save();

  return {
    transaction,
    customer,
    paymentAmount: amount,
    appliedToOutstanding,
    surplusAmount: excessAmount,
    requiresSurplusConfirmation: false,
  };
};

/*
  Get transaction history of a customer.
*/
const getCustomerTransactions = async (
  customerId,
  filters = {}
) => {
  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  const query = {
    customerId,
    isDeleted: false,
  };

  if (filters.type) {
    query.type = filters.type;
  }

  const transactions = await CustomerTransaction.find(query)
    .sort({ date: -1, createdAt: -1 });

  return transactions;
};

const updateCustomer = async (customerId, updates = {}) => {
  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  if (updates.name !== undefined) {
    const name = String(updates.name).trim();
    if (!name) throw new Error("Customer name is required");
    customer.name = name;
  }

  for (const field of ["phone", "address", "notes"]) {
    if (updates[field] !== undefined) {
      customer[field] = String(updates[field] ?? "").trim();
    }
  }

  if (updates.customerType !== undefined) {
    if (!["RETAIL", "WHOLESALE"].includes(updates.customerType)) {
      throw new Error("Customer type must be RETAIL or WHOLESALE");
    }
    customer.customerType = updates.customerType;
  }

  await customer.save();
  return customer;
};

const setCustomerActive = async (customerId, isActive) => {
  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  // Inactive customers cannot record payments in the current service.
  // Keep customers with an unsettled balance active so payments remain possible.
  if (
    !isActive &&
    (Number(customer.outstanding || 0) > 0 ||
      Number(customer.surplusAmount || 0) > 0)
  ) {
    throw new Error("Clear the customer balance before deactivating");
  }

  customer.isActive = isActive;
  await customer.save();
  return customer;
};

module.exports = {
  calculateCreditAmount,
  createCustomer,
  getCustomers,
  getCustomerById,
  addCredit,
  addPayment,
  getCustomerTransactions,
  updateCustomer,
  setCustomerActive,
};