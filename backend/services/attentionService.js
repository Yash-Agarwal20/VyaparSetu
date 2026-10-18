const Staff = require("../models/Staff");
const StaffTransaction = require("../models/StaffTransaction");
const Customer = require("../models/Customer");
const StockReceipt = require("../models/StockReceipt");
const seasonAttentionService = require("./seasonAttentionService");

const DAY_MS = 24 * 60 * 60 * 1000;

const parseAsOfDate = (value) => {
  if (value === undefined || value === "") {
    return new Date();
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("As of date must be a valid date");
  }

  return date;
};

const utcDay = (date) =>
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

const getDaysSince = (date, asOf) =>
  Math.max(0, Math.floor((utcDay(asOf) - utcDay(date)) / DAY_MS));

const getAttention = async (options = {}) => {
  const asOf = parseAsOfDate(options.asOf);

  const creditOverdueDays =
    options.creditOverdueDays === undefined ||
    options.creditOverdueDays === ""
      ? 30
      : Number(options.creditOverdueDays);

  if (
    !Number.isInteger(creditOverdueDays) ||
    creditOverdueDays < 0
  ) {
    throw new Error(
      "creditOverdueDays must be a non-negative whole number"
    );
  }

  const creditCutoff = new Date(asOf);
  creditCutoff.setUTCDate(
    creditCutoff.getUTCDate() - creditOverdueDays
  );

  const [
    activeStaffCount,
    outstandingResult,
    staffTransactions,
    oldCustomers,
    stockReceipts,
    seasonalResult,
  ] = await Promise.all([
    Staff.countDocuments({ isActive: true }),

    Customer.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          total: { $sum: "$outstanding" },
        },
      },
    ]),

    StaffTransaction.find({
      type: "GOODS",
      isDeleted: false,
      "goods.amount": null,
    })
      .populate("staffId", "name isActive")
      .sort({ date: 1 }),

    Customer.find({
      isActive: true,
      outstanding: { $gt: 0 },
      lastCreditDate: { $ne: null, $lte: creditCutoff },
    })
      .select("name phone customerType outstanding lastCreditDate")
      .sort({ lastCreditDate: 1 }),

    StockReceipt.find({
      status: { $in: ["PENDING", "DISCREPANCY"] },
    })
      .populate("supplierId", "name")
      .select(
        "supplierId invoiceNumber receivedDate status items createdAt"
      )
      .sort({ receivedDate: 1, createdAt: 1 }),

    seasonAttentionService.getSeasonAlerts({ asOf }),
  ]);

  const pendingStaffGoods = [];

  for (const transaction of staffTransactions) {
    const pendingGoods = transaction.goods.filter(
      (good) => good.amount === null || good.amount === undefined
    );

    for (const good of pendingGoods) {
      pendingStaffGoods.push({
        transactionId: transaction._id,
        staffId: transaction.staffId,
        transactionDate: transaction.date,
        description: good.description,
        amount: null,
        note: transaction.note,
      });
    }
  }

  const discrepancyReceipts = stockReceipts.filter(
    (receipt) => receipt.status === "DISCREPANCY"
  );

  const pendingReceipts = stockReceipts.filter(
    (receipt) => receipt.status === "PENDING"
  );

  const oldCreditItems = oldCustomers.map((customer) => ({
    customer,
    daysSinceLastCredit: getDaysSince(customer.lastCreditDate, asOf),
  }));

  const high = [
    ...pendingStaffGoods.map((item) => ({
      type: "PENDING_STAFF_GOODS_PRICE",
      priority: "HIGH",
      ...item,
    })),
    ...discrepancyReceipts.map((receipt) => ({
      type: "STOCK_DISCREPANCY",
      priority: "HIGH",
      receipt,
    })),
  ];

  const medium = [
    ...oldCreditItems.map((item) => ({
      type: "OLD_CUSTOMER_CREDIT",
      priority: "MEDIUM",
      ...item,
    })),
    ...pendingReceipts.map((receipt) => ({
      type: "UNVERIFIED_STOCK_RECEIPT",
      priority: "MEDIUM",
      receipt,
    })),
  ];

  const low = seasonalResult.alerts.map((alert) => ({
    ...alert,
    priority: "LOW",
  }));

  return {
    asOf,
    settings: {
      creditOverdueDays,
    },
    summary: {
      activeStaffCount,
      totalCustomerOutstanding: outstandingResult[0]?.total || 0,
      pendingStaffGoodsPriceCount: pendingStaffGoods.length,
      oldCustomerCreditCount: oldCreditItems.length,
      unverifiedStockReceiptCount: pendingReceipts.length,
      stockDiscrepancyCount: discrepancyReceipts.length,
      seasonalAlertCount: low.length,
      totalAttentionItems: high.length + medium.length + low.length,
    },
    attention: {
      high,
      medium,
      low,
    },
  };
};

module.exports = {
  getAttention,
};