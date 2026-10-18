const customerService = require("../services/customerService");

/*
  Create a customer
*/
const createCustomer = async (req, res) => {
  try {
    const customer = await customerService.createCustomer(req.body);

    res.status(201).json({
      success: true,
      message: "Customer created successfully",
      customer,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/*
  Get customers
*/
const getCustomers = async (req, res) => {
  try {
    const filters = {
      isActive:
        req.query.isActive !== undefined
          ? req.query.isActive === "true"
          : undefined,

      customerType: req.query.customerType,

      search: req.query.search,
    };

    const customers = await customerService.getCustomers(filters);

    res.status(200).json({
      success: true,
      count: customers.length,
      customers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/*
  Get a single customer
*/
const getCustomerById = async (req, res) => {
  try {
    const customer = await customerService.getCustomerById(
      req.params.id
    );

    res.status(200).json({
      success: true,
      customer,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

/*
  Add credit / udhaar
*/
const addCredit = async (req, res) => {
  try {
    const result = await customerService.addCredit(
      req.params.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Credit transaction recorded successfully",
      ...result,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

/*
  Add payment
*/
const addPayment = async (req, res) => {
  try {
    const result = await customerService.addPayment(
      req.params.id,
      req.body
    );

    /*
      Special case:
      Wholesale payment exceeds outstanding
      and requires user confirmation.
    */
    if (result.requiresSurplusConfirmation) {
      return res.status(200).json({
        success: true,
        requiresSurplusConfirmation: true,
        message: result.message,
        paymentAmount: result.paymentAmount,
        outstanding: result.outstanding,
        excessAmount: result.excessAmount,
      });
    }

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      ...result,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

/*
  Get customer transaction history
*/
const getCustomerTransactions = async (req, res) => {
  try {
    const filters = {
      type: req.query.type,
    };

    const transactions =
      await customerService.getCustomerTransactions(
        req.params.id,
        filters
      );

    res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

const updateCustomer = async (req, res) => {
  try {
    const customer = await customerService.updateCustomer(
      req.params.id,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Customer updated successfully",
      customer,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

const changeCustomerStatus = async (req, res, isActive) => {
  try {
    const customer = await customerService.setCustomerActive(
      req.params.id,
      isActive
    );

    res.status(200).json({
      success: true,
      message: isActive
        ? "Customer reactivated successfully"
        : "Customer deactivated successfully",
      customer,
    });
  } catch (error) {
    const statusCode =
      error.message === "Customer not found" ? 404 : 400;

    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

const activateCustomer = (req, res) =>
  changeCustomerStatus(req, res, true);

const deactivateCustomer = (req, res) =>
  changeCustomerStatus(req, res, false);

module.exports = {
  createCustomer,
  getCustomers,
  getCustomerById,
  addCredit,
  addPayment,
  getCustomerTransactions,
  updateCustomer,
  activateCustomer,
  deactivateCustomer, 
};