require("dotenv").config({ path: require("path").resolve(__dirname, "../.env.demo") });

const mongoose = require("mongoose");

const User = require("../models/User");
const Staff = require("../models/Staff");
const Attendance = require("../models/Attendance");
const StaffTransaction = require("../models/StaffTransaction");
const SalarySettlement = require("../models/SalarySettlement");
const Customer = require("../models/Customer");
const CustomerTransaction = require("../models/CustomerTransaction");
const Supplier = require("../models/Supplier");
const Product = require("../models/Product");
const Season = require("../models/Season");
const StockCheck = require("../models/StockCheck");
const StockReceipt = require("../models/StockReceipt");

const daysFromToday = (days) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
};

const seedDemo = async () => {
  const {
    MONGO_URI,
    OWNER_NAME,
    OWNER_EMAIL,
    OWNER_PASSWORD,
  } = process.env;

  if (!MONGO_URI || !OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
    throw new Error("Complete the required settings in .env.demo first");
  }

  if (OWNER_PASSWORD.length < 12) {
    throw new Error("The demo owner password must be at least 12 characters");
  }

  await mongoose.connect(MONGO_URI);

  if (!mongoose.connection.name.toLowerCase().includes("demo")) {
    throw new Error(
      "Safety stop: the connected database name must contain 'demo'"
    );
  }

  const models = [
    User,
    Staff,
    Attendance,
    StaffTransaction,
    SalarySettlement,
    Customer,
    CustomerTransaction,
    Supplier,
    Product,
    Season,
    StockCheck,
    StockReceipt,
  ];

  const counts = await Promise.all(
    models.map((Model) => Model.countDocuments())
  );

  if (counts.some((count) => count > 0)) {
    throw new Error(
      "Safety stop: the demo database is not empty; no records were added"
    );
  }

  const owner = await User.create({
    name: OWNER_NAME,
    email: OWNER_EMAIL,
    passwordHash: OWNER_PASSWORD,
    role: "OWNER",
  });

  const staff = await Staff.create({
    name: "Aarav Demo",
    phone: "9000000001",
    joiningDate: daysFromToday(-220),
    monthlySalary: 16000,
    defaultFreeAbsenceAllowance: 3,
    notes: "Fictional staff record for presentation",
  });

  const cycleStart = daysFromToday(-30);
  const cycleEnd = daysFromToday(0);

  const attendance = await Attendance.create({
    staffId: staff._id,
    date: daysFromToday(-8),
    status: "HALF_DAY",
    note: "Fictional demo attendance",
  });

  const staffTransaction = await StaffTransaction.create({
    staffId: staff._id,
    type: "ADVANCE",
    date: daysFromToday(-12),
    deductFrom: { cycleStartDate: cycleStart },
    amount: 1000,
    note: "Fictional demo advance",
  });

  await SalarySettlement.create({
    staffId: staff._id,
    cycleStartDate: cycleStart,
    cycleEndDate: cycleEnd,
    calculationStartDate: cycleStart,
    calculationEndDate: cycleEnd,
    baseSalary: 16000,
    attendance: {
      freeAbsenceAllowance: 3,
      absentDays: 0,
      halfDays: 1,
      chargeableAbsentDays: 0,
      deduction: 0,
    },
    advanceDeduction: 1000,
    goodsDeduction: 0,
    adjustments: [],
    netPayable: 15000,
    status: "CONFIRMED",
    includedAttendanceIds: [attendance._id],
    includedTransactionIds: [staffTransaction._id],
    notes: "Fictional salary settlement for presentation",
  });

  const customer = await Customer.create({
    name: "Meera Demo",
    phone: "9000000002",
    address: "Demo Village",
    customerType: "RETAIL",
    outstanding: 1800,
    surplusAmount: 0,
    lastCreditDate: daysFromToday(-45),
    lastPaymentDate: daysFromToday(-20),
    notes: "Fictional customer record for presentation",
  });

  await CustomerTransaction.create([
    {
      customerId: customer._id,
      type: "CREDIT",
      date: daysFromToday(-45),
      goods: [
        { description: "Hybrid maize seeds", amount: 1500 },
        { description: "Crop protection spray", amount: 900 },
      ],
      note: "Fictional demo credit",
    },
    {
      customerId: customer._id,
      type: "PAYMENT",
      date: daysFromToday(-20),
      amount: 600,
      appliedToOutstanding: 600,
      surplusAmount: 0,
      note: "Fictional demo payment",
    },
  ]);

  const supplier = await Supplier.create({
    name: "Green Field Demo Supplies",
    phone: "9000000003",
    address: "Demo Market",
    notes: "Fictional supplier for presentation",
  });

  const [seedProduct, pesticideProduct] = await Product.create([
    {
      name: "Golden Harvest Maize",
      category: "SEED",
      brand: "DemoAgri",
      crop: "Maize",
      variety: "GH-21",
      packaging: ["1 kg", "5 kg"],
      notes: "Fictional demo product",
    },
    {
      name: "Leaf Shield",
      category: "PESTICIDE",
      brand: "DemoAgri",
      crop: "Tomato",
      formulation: "Demo formulation",
      packaging: ["100 ml", "500 ml"],
      notes: "Fictional demo product",
    },
  ]);

  const season = await Season.create({
    name: "Demo Rabi Season",
    crops: ["Maize", "Tomato"],
    startDate: daysFromToday(15),
    endDate: daysFromToday(75),
    startReminderDaysBefore: 30,
    endReminderDaysBefore: 30,
    notes: "Fictional season for the college demo",
  });

  await StockCheck.create({
    productId: seedProduct._id,
    description: seedProduct.name,
    variety: seedProduct.variety,
    quantity: 8,
    unit: "packets",
    seasonId: season._id,
    stockPurpose: "CARRY_OVER",
    checkedAt: daysFromToday(-1),
    note: "Fictional carry-over stock for seasonal attention demo",
  });

  await StockReceipt.create([
    {
      supplierId: supplier._id,
      invoiceNumber: "DEMO-INV-1001",
      invoiceDate: daysFromToday(-5),
      receivedDate: daysFromToday(-4),
      items: [
        {
          description: seedProduct.name,
          productId: seedProduct._id,
          brand: seedProduct.brand,
          crop: seedProduct.crop,
          variety: seedProduct.variety,
          expectedQuantity: 50,
          unit: "packets",
          unitPrice: 120,
          lineTotal: 6000,
          verificationStatus: "PENDING",
        },
      ],
      status: "PENDING",
      finalizedAt: daysFromToday(-4),
      notes: "Fictional pending receipt for presentation",
    },
    {
      supplierId: supplier._id,
      invoiceNumber: "DEMO-INV-1002",
      invoiceDate: daysFromToday(-3),
      receivedDate: daysFromToday(-2),
      items: [
        {
          description: pesticideProduct.name,
          productId: pesticideProduct._id,
          brand: pesticideProduct.brand,
          crop: pesticideProduct.crop,
          formulation: pesticideProduct.formulation,
          expectedQuantity: 20,
          receivedQuantity: 18,
          unit: "bottles",
          unitPrice: 250,
          lineTotal: 5000,
          verificationStatus: "DISCREPANCY",
          verificationNote: "Two bottles short in this fictional example",
        },
      ],
      status: "DISCREPANCY",
      finalizedAt: daysFromToday(-2),
      notes: "Fictional discrepancy receipt for presentation",
    },
  ]);

  console.log("Demo owner and fictional demo data created successfully");
  console.log("Database:", mongoose.connection.name);
  console.log("Demo login email:", owner.email);
};

seedDemo()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });