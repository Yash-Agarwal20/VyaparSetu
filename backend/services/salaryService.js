const Staff = require("../models/Staff");
const Attendance = require("../models/Attendance");
const StaffTransaction = require("../models/StaffTransaction");
const { getEmploymentPeriodForDate } = require("./staffEmploymentService");

// ==================================================
// DATE HELPERS
// ==================================================

const startOfDay = (date) => {
  const result = new Date(date);

  result.setHours(0, 0, 0, 0);

  return result;
};

const endOfDay = (date) => {
  const result = new Date(date);

  result.setHours(23, 59, 59, 999);

  return result;
};

// ==================================================
// GET SALARY CYCLE
// ==================================================

const getSalaryCycle = (staff, referenceDate = new Date()) => {
  if (!staff) throw new Error("Staff member is required to determine salary cycle");
  const reference = startOfDay(referenceDate);
  const employmentPeriod = getEmploymentPeriodForDate(staff, reference);
  if (!employmentPeriod) {
    throw new Error("Staff was not employed on the selected date");
  }

  const joiningDate = startOfDay(employmentPeriod.startDate);
  const elapsedDays = Math.floor((reference.getTime() - joiningDate.getTime()) / 86400000);
  const cycleNumber = Math.floor(elapsedDays / 30);
  const cycleStart = new Date(joiningDate.getTime() + cycleNumber * 30 * 86400000);
  const cycleEnd = new Date(cycleStart.getTime() + 29 * 86400000);

  return {
    cycleStartDate: startOfDay(cycleStart),
    cycleEndDate: endOfDay(cycleEnd),
    employmentPeriod,
  };
};

// ==================================================
// GET EMPLOYMENT PERIOD INSIDE SALARY CYCLE
// ==================================================

const getCalculationPeriod = (
  employmentPeriod,
  cycleStartDate,
  cycleEndDate,
  referenceDate
) => {
  let calculationStartDate = startOfDay(cycleStartDate);
  const periodStart = startOfDay(employmentPeriod.startDate);
  if (periodStart > calculationStartDate) calculationStartDate = periodStart;

  let calculationEndDate = new Date(cycleEndDate);
  if (employmentPeriod.endDate) {
    const periodEnd = startOfDay(employmentPeriod.endDate);
    if (periodEnd < startOfDay(calculationEndDate)) calculationEndDate = endOfDay(periodEnd);
  }

  const asOfDate = startOfDay(referenceDate);
  if (asOfDate < startOfDay(calculationEndDate)) calculationEndDate = endOfDay(asOfDate);

  if (calculationStartDate > calculationEndDate) return null;
  return { calculationStartDate, calculationEndDate };
};

// ==================================================
// COUNT EMPLOYMENT DAYS
// ==================================================

const getInclusiveDays = (startDate, endDate) => {
  const start = startOfDay(startDate);
  const end = startOfDay(endDate);

  const difference =
    end.getTime() - start.getTime();

  return (
    Math.floor(
      difference / (1000 * 60 * 60 * 24)
    ) + 1
  );
};

// ==================================================
// CALCULATE ATTENDANCE
// ==================================================

const calculateAttendance = ({
  attendanceRecords,
  calculationStartDate,
  calculationEndDate,
  freeAbsenceAllowance,
  dailySalary,
}) => {
  /*
   * Only records inside the actual employment
   * period count.
   */

  const validAttendance =
    attendanceRecords.filter((record) => {
      const date = startOfDay(record.date);

      return (
        date >= startOfDay(calculationStartDate) &&
        date <= startOfDay(calculationEndDate)
      );
    });

  let absentDays = 0;
  let halfDays = 0;

  for (const record of validAttendance) {
    if (record.status === "ABSENT") {
      absentDays += 1;
    }

    if (record.status === "HALF_DAY") {
      halfDays += 1;
    }
  }

  /*
   * For the free absence allowance:
   *
   * Full absence = 1 day
   * Half day     = 0.5 day
   *
   * Example:
   * 2 ABSENT + 2 HALF_DAY
   *
   * absence equivalent =
   * 2 + (2 × 0.5)
   * = 3 days
   */

  const absenceEquivalent =
    absentDays + halfDays * 0.5;

  const chargeableAbsenceEquivalent = Math.max(
    0,
    absenceEquivalent - freeAbsenceAllowance
  );

  const attendanceDeduction =
    chargeableAbsenceEquivalent * dailySalary;

  /*
   * Keep chargeableAbsentDays as the
   * actual day-equivalent amount.
   */

  return {
    absentDays,
    halfDays,
    chargeableAbsentDays:
      chargeableAbsenceEquivalent,
    deduction: attendanceDeduction,
    includedAttendanceIds:
      validAttendance.map(
        (record) => record._id
      ),
  };
};

// ==================================================
// CALCULATE TRANSACTION DEDUCTIONS
// ==================================================

const calculateTransactions = ({
  transactions,
}) => {
  let advanceDeduction = 0;
  let goodsDeduction = 0;

  const includedTransactionIds = [];

  let pendingGoodsCount = 0;
  const pendingGoods = [];

  for (const transaction of transactions) {
    includedTransactionIds.push(
      transaction._id
    );

    // ----------------------------------------------
    // ADVANCE
    // ----------------------------------------------

    if (transaction.type === "ADVANCE") {
      advanceDeduction +=
        Number(transaction.amount || 0);

      continue;
    }

    // ----------------------------------------------
    // GOODS
    // ----------------------------------------------

    if (transaction.type === "GOODS") {
      for (const item of transaction.goods || []) {
        /*
         * null means price hasn't been decided yet.
         */

        if (
          item.amount === null ||
          item.amount === undefined
        ) {
          pendingGoodsCount += 1;

          pendingGoods.push({
            transactionId: transaction._id,
            description: item.description,
          });

          continue;
        }

        goodsDeduction += Number(item.amount);
      }
    }
  }

  return {
    advanceDeduction,
    goodsDeduction,
    pendingGoodsCount,
    pendingGoods,
    includedTransactionIds,
  };
};

// ==================================================
// MAIN SALARY CALCULATION
// ==================================================

const calculateSalary = async ({
  staffId,
  referenceDate = new Date(),
  adjustments = [],
}) => {
  const staff = await Staff.findById(staffId);
  if (!staff) throw new Error("Staff member not found");

  const asOfDate = startOfDay(referenceDate);
  if (Number.isNaN(asOfDate.getTime())) throw new Error("Invalid salary calculation date");
  if (asOfDate > startOfDay(new Date())) throw new Error("Salary cannot be calculated for a future date");

  const { cycleStartDate, cycleEndDate, employmentPeriod } = getSalaryCycle(staff, asOfDate);
  const calculationPeriod = getCalculationPeriod(
    employmentPeriod,
    cycleStartDate,
    cycleEndDate,
    asOfDate
  );
  if (!calculationPeriod) throw new Error("Staff was not employed during this salary cycle");

  const { calculationStartDate, calculationEndDate } = calculationPeriod;
  const dailySalary = Number(staff.monthlySalary) / 30;
  const employmentDays = getInclusiveDays(calculationStartDate, calculationEndDate);
  const earnedBaseSalary = Math.round(employmentDays * dailySalary * 100) / 100;
  const baseSalary = Number(staff.monthlySalary);
  const employmentDeduction = Math.round(Math.max(0, baseSalary - earnedBaseSalary) * 100) / 100;

  const attendanceRecords = await Attendance.find({
    staffId,
    date: { $gte: cycleStartDate, $lte: cycleEndDate },
  });
  const attendance = calculateAttendance({
    attendanceRecords,
    calculationStartDate,
    calculationEndDate,
    freeAbsenceAllowance: staff.defaultFreeAbsenceAllowance,
    dailySalary,
  });

  const transactions = await StaffTransaction.find({
    staffId,
    isDeleted: false,
    "deductFrom.cycleStartDate": cycleStartDate,
    date: { $gte: calculationStartDate, $lte: calculationEndDate },
  });
  const transactionData = calculateTransactions({ transactions });

  const salaryAdjustments = [...adjustments];
  if (employmentDeduction > 0) {
    const unearnedDays = Math.max(0, 30 - employmentDays);
    const isExitedPeriod = Boolean(employmentPeriod.endDate) &&
      startOfDay(employmentPeriod.endDate) <= asOfDate;
    salaryAdjustments.push({
      amount: -employmentDeduction,
      reason: isExitedPeriod
        ? `Salary after exit date (${unearnedDays} unearned day${unearnedDays === 1 ? "" : "s"})`
        : `Not accrued after selected date (${unearnedDays} unearned day${unearnedDays === 1 ? "" : "s"})`,
    });
  }
  const adjustmentTotal = salaryAdjustments.reduce(
    (total, adjustment) => total + Number(adjustment.amount || 0),
    0
  );
  const netPayable = baseSalary - attendance.deduction -
    transactionData.advanceDeduction - transactionData.goodsDeduction + adjustmentTotal;
  const cycleComplete = asOfDate >= startOfDay(cycleEndDate);
  const employmentPeriodClosed = Boolean(employmentPeriod.endDate) &&
    startOfDay(employmentPeriod.endDate) <= asOfDate;

  return {
    staff: { id: staff._id, name: staff.name, monthlySalary: staff.monthlySalary },
    cycle: { cycleStartDate, cycleEndDate },
    calculationPeriod: {
      calculationStartDate,
      calculationEndDate,
      employmentDays,
      employmentPeriodClosed,
      settlementEligible: cycleComplete || employmentPeriodClosed,
    },
    salary: { dailySalary, baseSalary, earnedBaseSalary, employmentDeduction },
    attendance: {
      freeAbsenceAllowance: staff.defaultFreeAbsenceAllowance,
      absentDays: attendance.absentDays,
      halfDays: attendance.halfDays,
      chargeableAbsentDays: attendance.chargeableAbsentDays,
      deduction: attendance.deduction,
    },
    transactions: {
      advanceDeduction: transactionData.advanceDeduction,
      goodsDeduction: transactionData.goodsDeduction,
      pendingGoodsCount: transactionData.pendingGoodsCount,
      pendingGoods: transactionData.pendingGoods,
    },
    adjustments: salaryAdjustments,
    adjustmentTotal,
    netPayable,
    includedAttendanceIds: attendance.includedAttendanceIds,
    includedTransactionIds: transactionData.includedTransactionIds,
  };
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  getSalaryCycle,
  getCalculationPeriod,
  calculateSalary,
};