const mongoose = require("mongoose");

const SalarySettlement = require("../models/SalarySettlement");
const Customer = require("../models/Customer");
const CustomerTransaction = require("../models/CustomerTransaction");
const StockReceipt = require("../models/StockReceipt");
const StockCheck = require("../models/StockCheck");

const RECEIPT_STATUSES = [
  "DRAFT",
  "PENDING",
  "VERIFIED",
  "DISCREPANCY",
];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseDate = (value, fieldName) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }

  return date;
};

const addDateRange = (query, fieldName, filters) => {
  const range = {};

  if (filters.from) {
    range.$gte = parseDate(filters.from, "From date");
  }

  if (filters.to) {
    range.$lte = parseDate(filters.to, "To date");
  }

  if (
    range.$gte &&
    range.$lte &&
    range.$gte > range.$lte
  ) {
    throw new Error("From date must be earlier than or equal to To date");
  }

  if (Object.keys(range).length > 0) {
    query[fieldName] = range;
  }
};

const sum = (items, getter) =>
  items.reduce((total, item) => total + Number(getter(item) || 0), 0);

const getSalaryReport = async (filters = {}) => {
  const query = {};

  if (filters.staffId) {
    if (!isValidId(filters.staffId)) {
      throw new Error("Invalid staff ID");
    }
    query.staffId = filters.staffId;
  }

  if (filters.status) {
    if (!["DRAFT", "CONFIRMED", "PAID"].includes(filters.status)) {
      throw new Error("Invalid salary settlement status");
    }
    query.status = filters.status;
  }

  addDateRange(query, "cycleStartDate", filters);

  const settlements = await SalarySettlement.find(query)
    .populate("staffId", "name phone isActive")
    .sort({ cycleStartDate: -1, createdAt: -1 });

  const totalAdjustments = sum(
    settlements,
    (settlement) =>
      sum(settlement.adjustments || [], (adjustment) => adjustment.amount)
  );

  return {
    summary: {
      settlementCount: settlements.length,
      totalNetPayable: sum(settlements, (item) => item.netPayable),
      totalPaid: sum(
        settlements.filter((item) => item.status === "PAID"),
        (item) => item.netPayable
      ),
      totalNotYetPaid: sum(
        settlements.filter((item) => item.status !== "PAID"),
        (item) => item.netPayable
      ),
      totalAttendanceDeduction: sum(
        settlements,
        (item) => item.attendance?.deduction
      ),
      totalAdvanceDeduction: sum(
        settlements,
        (item) => item.advanceDeduction
      ),
      totalGoodsDeduction: sum(
        settlements,
        (item) => item.goodsDeduction
      ),
      totalAdjustments,
    },
    settlements,
  };
};

const getUdhaarReport = async (filters = {}) => {
  const customerQuery = {};

  if (filters.includeInactive !== "true") {
    customerQuery.isActive = true;
  }

  if (filters.customerId) {
    if (!isValidId(filters.customerId)) {
      throw new Error("Invalid customer ID");
    }
    customerQuery._id = filters.customerId;
  }

  const customers = await Customer.find(customerQuery).sort({
    outstanding: -1,
    name: 1,
  });

  const customerIds = customers.map((customer) => customer._id);
  const transactionQuery = {
    customerId: { $in: customerIds },
    isDeleted: false,
  };

  addDateRange(transactionQuery, "date", filters);

  const transactions = customerIds.length
    ? await CustomerTransaction.find(transactionQuery)
        .populate("customerId", "name phone customerType")
        .sort({ date: -1, createdAt: -1 })
    : [];

  const creditTransactions = transactions.filter(
    (transaction) => transaction.type === "CREDIT"
  );
  const paymentTransactions = transactions.filter(
    (transaction) => transaction.type === "PAYMENT"
  );

  return {
    summary: {
      customerCount: customers.length,
      totalOutstanding: sum(customers, (customer) => customer.outstanding),
      totalSurplus: sum(customers, (customer) => customer.surplusAmount),
      creditTransactionCount: creditTransactions.length,
      creditAmountInPeriod: sum(
        creditTransactions,
        (transaction) =>
          sum(transaction.goods || [], (good) => good.amount)
      ),
      paymentTransactionCount: paymentTransactions.length,
      paymentAmountInPeriod: sum(
        paymentTransactions,
        (transaction) => transaction.amount
      ),
      surplusRecordedInPeriod: sum(
        paymentTransactions,
        (transaction) => transaction.surplusAmount
      ),
    },
    customers,
    transactions,
  };
};

const getStockReport = async (filters = {}) => {
  const receiptQuery = {};
  const stockCheckQuery = {};

  if (filters.supplierId) {
    if (!isValidId(filters.supplierId)) {
      throw new Error("Invalid supplier ID");
    }
    receiptQuery.supplierId = filters.supplierId;
  }

  if (filters.status) {
    if (!RECEIPT_STATUSES.includes(filters.status)) {
      throw new Error("Invalid stock receipt status");
    }
    receiptQuery.status = filters.status;
  }

  if (filters.productId) {
    if (!isValidId(filters.productId)) {
      throw new Error("Invalid product ID");
    }
    stockCheckQuery.productId = filters.productId;
  }

  if (filters.seasonId) {
    if (!isValidId(filters.seasonId)) {
      throw new Error("Invalid season ID");
    }
    stockCheckQuery.seasonId = filters.seasonId;
  }

  addDateRange(receiptQuery, "receivedDate", filters);
  addDateRange(stockCheckQuery, "checkedAt", filters);

  const [receipts, stockChecks] = await Promise.all([
    StockReceipt.find(receiptQuery)
      .populate("supplierId", "name phone")
      .populate("items.productId", "name category brand crop variety")
      .sort({ receivedDate: -1, createdAt: -1 }),

    StockCheck.find(stockCheckQuery)
      .populate("productId", "name category brand crop variety")
      .populate("seasonId", "name crops startDate endDate")
      .sort({ checkedAt: -1, createdAt: -1 }),
  ]);

  return {
    summary: {
      receiptCount: receipts.length,
      draftReceiptCount: receipts.filter(
        (receipt) => receipt.status === "DRAFT"
      ).length,
      pendingReceiptCount: receipts.filter(
        (receipt) => receipt.status === "PENDING"
      ).length,
      discrepancyReceiptCount: receipts.filter(
        (receipt) => receipt.status === "DISCREPANCY"
      ).length,
      verifiedReceiptCount: receipts.filter(
        (receipt) => receipt.status === "VERIFIED"
      ).length,
      stockCheckCount: stockChecks.length,
    },
    receipts,
    stockChecks,
  };
};

module.exports = {
  getSalaryReport,
  getUdhaarReport,
  getStockReport,
};