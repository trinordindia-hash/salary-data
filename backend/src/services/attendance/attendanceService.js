export const calculateHours = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;

  const parseClock = (value) => {
    const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]) + (Number(match[3] || 0) >= 30 ? 1 : 0);
  };

  const startMinutes = parseClock(checkIn);
  let endMinutes = parseClock(checkOut);
  if (startMinutes === null || endMinutes === null) return 0;
  if (endMinutes < startMinutes) endMinutes += 24 * 60;

  return (endMinutes - startMinutes) / 60;
};
