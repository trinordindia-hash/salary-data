const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatPeriodForFilename = (period) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period || '');
  if (!match) return period;
  const [, year, month] = match;
  return `${monthNames[Number(month) - 1]}-${year}`;
};
