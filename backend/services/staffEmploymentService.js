const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const getEmploymentPeriods = (staff) => {
  const periods = Array.isArray(staff.employmentPeriods)
    ? staff.employmentPeriods
    : [];

  if (periods.length) return periods;

  // Backward compatibility for staff records created before periods were tracked.
  return [{
    startDate: staff.joiningDate,
    endDate: staff.exitDate || null,
    exitReason: staff.exitReason || "",
  }];
};

const getEmploymentPeriodForDate = (staff, value) => {
  const date = startOfDay(value);
  return getEmploymentPeriods(staff).find((period) => {
    const start = startOfDay(period.startDate);
    const end = period.endDate ? startOfDay(period.endDate) : null;
    return date >= start && (!end || date <= end);
  }) || null;
};

const getOpenEmploymentPeriod = (staff) => {
  const periods = getEmploymentPeriods(staff);
  return [...periods].reverse().find((period) => !period.endDate) || null;
};

module.exports = {
  getEmploymentPeriods,
  getEmploymentPeriodForDate,
  getOpenEmploymentPeriod,
};