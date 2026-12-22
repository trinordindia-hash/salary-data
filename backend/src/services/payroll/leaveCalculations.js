export const calculateLeaveDays = ({ paidLeaveDays, unpaidLeaveDays }, paidLeaveAllowance) => {
  const coveredUnpaidDays = Math.min(unpaidLeaveDays, Math.max(Number(paidLeaveAllowance) || 0, 0));
  return {
    paidLeaveDays: paidLeaveDays + coveredUnpaidDays,
    unpaidLeaveDays: unpaidLeaveDays - coveredUnpaidDays,
  };
};
