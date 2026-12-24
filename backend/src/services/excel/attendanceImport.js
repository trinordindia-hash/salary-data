import * as XLSX from '@e965/xlsx';

const employeeCodePattern = /^(employee\s*(code|id)|emp(\.|loyee)?\s*(code|id))\s*:?$/i;
const propertyAliases = [
  ['shift', /^shift$/i],
  ['checkIn', /^(in\s*time|check\s*in)$/i],
  ['checkOut', /^(out\s*time|check\s*out)$/i],
  ['lateBy', /^late(\s*by)?$/i],
  ['earlyBy', /^early(\s*by)?$/i],
  ['overtime', /^(total\s*)?(ot|over\s*time)(\s*duration)?$/i],
  ['duration', /^duration$/i],
  ['totalDuration', /^(t\s*duration|total\s*duration)$/i],
  ['status', /^status$/i],
];
const summaryAliases = [
  ['present', /^total\s*present$/i],
  ['absent', /^total\s*absent$/i],
  ['leaveTaken', /^total\s*leave\s*taken$/i],
  ['weeklyOffPresent', /^total\s*weekly\s*off\s*present$/i],
  ['duration', /^total\s*duration$/i],
  ['overtime', /^total\s*(ot|over\s*time)$/i],
  ['lateBy', /^total\s*late\s*by$/i],
  ['earlyBy', /^total\s*early\s*by$/i],
];
const monthNames = [
  ['jan', 'january'], ['feb', 'february'], ['mar', 'march'], ['apr', 'april'],
  ['may', 'may'], ['jun', 'june'], ['jul', 'july'], ['aug', 'august'],
  ['sep', 'september'], ['oct', 'october'], ['nov', 'november'], ['dec', 'december'],
];

const asText = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && value.text) return String(value.text).trim();
  if (typeof value === 'object' && value.result !== undefined) return asText(value.result);
  return String(value).trim();
};

const normalizeLabel = (value) => asText(value).replace(/\s+/g, ' ').replace(/:$/, '').trim();

const isEmpty = (value) => value === null || value === undefined || asText(value) === '';

const parsePeriod = (period) => {
  const match = /^(\d{4})-(\d{2})$/.exec(period || '');
  if (!match) throw new Error('A reporting month in YYYY-MM format is required.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) throw new Error('The reporting month is invalid.');
  return { year, month, daysInMonth: new Date(Date.UTC(year, month, 0)).getUTCDate() };
};

const dateFromCell = (value, periodInfo) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (Number.isInteger(value) && value >= 1 && value <= 31) {
      if (value > periodInfo.daysInMonth) return null;
      return new Date(Date.UTC(periodInfo.year, periodInfo.month - 1, value));
    }
    if (value >= 20000) {
      const excelDate = XLSX.SSF.parse_date_code(value);
      if (excelDate) return new Date(Date.UTC(excelDate.y, excelDate.m - 1, excelDate.d));
    }
  }
  const text = asText(value);
  if (!text) return null;
  const namedMonth = /^(\d{1,2})[\s/-]+([a-z]{3,9})(?:[\s/-]+(\d{4}))?$/i.exec(text);
  if (namedMonth) {
    const monthIndex = monthNames.findIndex(([shortName, fullName]) =>
      shortName === namedMonth[2].toLowerCase() || fullName === namedMonth[2].toLowerCase()
    );
    if (monthIndex < 0) return null;
    const date = new Date(Date.UTC(
      Number(namedMonth[3] || periodInfo.year),
      monthIndex,
      Number(namedMonth[1])
    ));
    if (date.getUTCMonth() !== monthIndex || date.getUTCDate() !== Number(namedMonth[1])) return null;
    return date;
  }
  const dayOnly = /^(\d{1,2})$/.exec(text);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    if (day < 1 || day > periodInfo.daysInMonth) return null;
    return new Date(Date.UTC(periodInfo.year, periodInfo.month - 1, day));
  }
  const explicitDate = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (explicitDate) {
    const [, first, second, yearText] = explicitDate;
    const firstNumber = Number(first);
    const secondNumber = Number(second);
    const day = firstNumber > 12 ? firstNumber : secondNumber;
    const month = firstNumber > 12 ? secondNumber : firstNumber;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(Number(yearText), month - 1, day));
    }
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }
  return null;
};

const formatClockOrDuration = (value, { duration = false } = {}) => {
  if (isEmpty(value)) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${String(value.getUTCHours()).padStart(2, '0')}:${String(value.getUTCMinutes()).padStart(2, '0')}`;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const minutes = Math.round((duration ? value : value % 1) * 24 * 60);
    const hours = Math.floor(minutes / 60);
    return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }
  const text = asText(value);
  const match = /^(-?\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(text);
  if (!match) return text;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  const totalMinutes = Math.abs(hours) * 60 + minutes + (seconds >= 30 ? 1 : 0);
  const sign = hours < 0 ? '-' : '';
  return `${sign}${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
};

const classifyStatus = (value) => {
  const original = asText(value).toUpperCase().replace(/\s+/g, '');
  if (original === 'P') return { status: 'present', originalStatus: asText(value) };
  if (original === 'A') return { status: 'absent', originalStatus: asText(value) };
  if (original === 'P(LATE)') return { status: 'present', originalStatus: asText(value), late: true };
  if (original === 'P(EARLY)') return { status: 'present', originalStatus: asText(value), early: true };
  if (['WO', 'W/O', 'WEEKLYOFF', 'WEEKLY_OFF'].includes(original)) {
    return { status: 'weekly_off', originalStatus: asText(value) };
  }
  if (['L', 'LEAVE', 'PL', 'CL', 'SL', 'EL'].includes(original)) {
    return { status: 'leave', originalStatus: asText(value) };
  }
  return null;
};

const cellLabel = (row, endColumn) => {
  const cells = row.slice(0, endColumn).map(normalizeLabel).filter(Boolean);
  return cells.join(' ').replace(/\s+/g, ' ').trim();
};

const findValueAfterLabel = (rows, startRow, endRow, aliases) => {
  for (let rowIndex = startRow; rowIndex < endRow; rowIndex += 1) {
    const row = rows[rowIndex] || [];
    for (let column = 0; column < row.length; column += 1) {
      const cell = normalizeLabel(row[column]);
      const inline = aliases.find(([, pattern]) => {
        const label = cell.split(':', 1)[0].trim();
        return pattern.test(label) && cell.includes(':');
      });
      if (inline) return cell.slice(cell.indexOf(':') + 1).trim();
      const alias = aliases.find(([, pattern]) => pattern.test(cell));
      if (!alias) continue;
      for (let valueColumn = column + 1; valueColumn < Math.min(row.length, column + 5); valueColumn += 1) {
        if (!isEmpty(row[valueColumn])) return row[valueColumn];
      }
      const nextRow = rows[rowIndex + 1] || [];
      if (!isEmpty(nextRow[column])) return nextRow[column];
    }
  }
  return null;
};

const parseEmployeeCodeFromRow = (row) => {
  for (let column = 0; column < row.length; column += 1) {
    const value = normalizeLabel(row[column]);
    const inline = /^(?:employee\s*(?:code|id)|emp\s*(?:code|id))\s*[:#-]\s*(.+)$/i.exec(value);
    if (inline) return inline[1].trim();
    if (!employeeCodePattern.test(value)) continue;
    for (let nextColumn = column + 1; nextColumn < Math.min(row.length, column + 5); nextColumn += 1) {
      if (!isEmpty(row[nextColumn])) return asText(row[nextColumn]);
    }
  }
  return null;
};

const parseEmployeeCodeAt = (rows, rowIndex) => {
  const row = rows[rowIndex] || [];
  const directCode = parseEmployeeCodeFromRow(row);
  if (directCode) return directCode;

  const nextRow = rows[rowIndex + 1] || [];
  for (let column = 0; column < row.length; column += 1) {
    if (!employeeCodePattern.test(normalizeLabel(row[column]))) continue;
    if (!isEmpty(nextRow[column])) return asText(nextRow[column]);
    for (let nextColumn = column + 1; nextColumn < nextRow.length; nextColumn += 1) {
      if (!isEmpty(nextRow[nextColumn])) return asText(nextRow[nextColumn]);
    }
  }
  return null;
};

const findDateHeader = (rows, periodInfo) => {
  let best = null;
  let bestOtherMonth = null;
  rows.forEach((row, rowIndex) => {
    const columns = [];
    const otherMonthColumns = [];
    row.forEach((value, column) => {
      const date = dateFromCell(value, periodInfo);
      if (date) {
        if (date.getUTCFullYear() === periodInfo.year && date.getUTCMonth() === periodInfo.month - 1) {
          columns.push({ column, date });
        } else {
          otherMonthColumns.push({ column, date });
        }
      }
    });
    if (columns.length > (best?.columns.length || 0)) best = { rowIndex, columns };
    if (otherMonthColumns.length > (bestOtherMonth?.columns.length || 0)) {
      bestOtherMonth = { rowIndex, columns: otherMonthColumns };
    }
  });
  const minimumColumns = Math.min(28, periodInfo.daysInMonth);
  if ((!best || best.columns.length < minimumColumns) && bestOtherMonth?.columns.length >= minimumColumns) {
    const date = bestOtherMonth.columns[0].date;
    throw new Error(`Workbook date columns are for ${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}, not the selected period ${periodInfo.year}-${String(periodInfo.month).padStart(2, '0')}.`);
  }
  if (!best || best.columns.length < minimumColumns) {
    throw new Error(`Could not detect at least ${minimumColumns} date columns for ${periodInfo.year}-${String(periodInfo.month).padStart(2, '0')}. Check that the selected month matches the workbook.`);
  }
  return best;
};

const normalizeSaiLabel = (value) => asText(value).replace(/\s+/g, ' ').trim();
const saiEmployeeCodeLabel = /^(?:employee\s*(?:code|id)|emp(?:loyee)?\.?\s*(?:code|id))\s*[:#-]*(.*)$/i;
const saiEmployeeNameLabel = /^(?:employee\s*)?name\s*[:#-]*(.*)$/i;
const saiSummaryPattern = /\btotal\s+present\s*[-:]\s*\d+/i;

const findSaiMetadata = (row, labelPattern, endColumn = row.length) => {
  for (let column = 0; column < row.length && column < endColumn; column += 1) {
    const match = labelPattern.exec(normalizeSaiLabel(row[column]));
    if (!match) continue;
    const inlineValue = (match[1] || '').trim();
    if (inlineValue) return { column, value: inlineValue };
    for (let valueColumn = column + 1; valueColumn < Math.min(row.length, endColumn); valueColumn += 1) {
      if (!isEmpty(row[valueColumn])) return { column, value: asText(row[valueColumn]) };
    }
    return { column, value: '' };
  }
  return null;
};

const findSaiEmployeeHeader = (row, rowIndex) => {
  const nameLabel = findSaiMetadata(row, saiEmployeeNameLabel);
  const codeLabel = findSaiMetadata(row, saiEmployeeCodeLabel, nameLabel?.column ?? row.length);
  if (!codeLabel?.value) return null;
  return {
    rowIndex,
    employeeId: String(codeLabel.value).trim(),
    name: nameLabel?.value || '',
  };
};

const parseSaiSummary = (rows, startRow, endRow) => {
  const patterns = [
    ['present', /\btotal\s+present\s*[-:]\s*(\d+)/i],
    ['absent', /\btotal\s+absent\s*[-:]\s*(\d+)/i],
    ['leaveTaken', /\btotal\s+leave\s+taken\s*[-:]\s*(\d+)/i],
    ['weeklyOffPresent', /\btotal\s+weekly\s+off\s+present\s*[-:]\s*(\d+)/i],
    ['duration', /\btotal\s+duration\s*[-:]\s*(\d+:[0-5]\d(?::[0-5]\d)?)/i],
    ['overtime', /\btotal\s+(?:over\s*time|ot)\s*[-:]\s*(\d+:[0-5]\d(?::[0-5]\d)?)/i],
    ['lateBy', /\btotal\s+late\s*by\s*[-:]\s*(\d+:[0-5]\d(?::[0-5]\d)?)/i],
    ['earlyBy', /\btotal\s+early\s*by\s*[-:]\s*(\d+:[0-5]\d(?::[0-5]\d)?)/i],
  ];
  for (let rowIndex = startRow; rowIndex < endRow; rowIndex += 1) {
    const rowText = (rows[rowIndex] || []).map(asText).filter(Boolean).join(' ');
    if (!saiSummaryPattern.test(rowText)) continue;
    const summary = {};
    for (const [key, pattern] of patterns) {
      const value = pattern.exec(rowText)?.[1];
      summary[key] = value === undefined
        ? null
        : ['duration', 'overtime', 'lateBy', 'earlyBy'].includes(key)
          ? formatClockOrDuration(value, { duration: true })
          : Number(value);
    }
    return summary;
  }
  return null;
};

const findSaiReportPeriod = (rows) => {
  const rangePattern = /(\d{1,2})[-/\s]+([a-z]{3,9})[-/\s]+(\d{4})\s+to\s+(\d{1,2})[-/\s]+([a-z]{3,9})[-/\s]+(\d{4})/i;
  for (const row of rows) {
    for (const cell of row || []) {
      const match = rangePattern.exec(asText(cell));
      if (!match) continue;
      const firstMonth = monthNames.findIndex(([shortName, fullName]) =>
        shortName === match[2].toLowerCase() || fullName === match[2].toLowerCase()
      );
      const lastMonth = monthNames.findIndex(([shortName, fullName]) =>
        shortName === match[5].toLowerCase() || fullName === match[5].toLowerCase()
      );
      const firstDate = Number(match[1]);
      const lastDate = Number(match[4]);
      const year = Number(match[3]);
      if (firstMonth >= 0 && firstMonth === lastMonth && year === Number(match[6]) && firstDate <= lastDate) {
        return { year, month: firstMonth + 1 };
      }
    }
  }
  return null;
};

const detectPeriodFromDateColumns = (rows) => {
  let detected = null;
  for (const row of rows) {
    const periods = new Map();
    for (const value of row || []) {
      let date = null;
      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        date = value;
      } else if (typeof value === 'number' && value >= 20000) {
        const excelDate = XLSX.SSF.parse_date_code(value);
        if (excelDate) date = new Date(Date.UTC(excelDate.y, excelDate.m - 1, excelDate.d));
      } else {
        const text = asText(value);
        if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(text)) {
          date = dateFromCell(text, { year: 2000, month: 1, daysInMonth: 31 });
        } else {
          const namedMonth = /^(\d{1,2})[\s/-]+([a-z]{3,9})[\s/-]+(\d{4})$/i.exec(text);
          if (namedMonth) date = dateFromCell(text, { year: Number(namedMonth[3]), month: 1, daysInMonth: 31 });
        }
      }
      if (!date) continue;
      const period = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      if (!periods.has(period)) periods.set(period, new Set());
      periods.get(period).add(date.toISOString().slice(0, 10));
    }
    for (const [period, dates] of periods) {
      const count = dates.size;
      if (count > (detected?.count || 0)) detected = { period, count };
    }
  }
  return detected && detected.count >= 15 ? detected.period : null;
};

const parseSaiAsianSheet = (rows, periodInfo, sheetName) => {
  const hasEmployeeCodeLabel = rows.some((row) => row.some((value) => saiEmployeeCodeLabel.test(normalizeSaiLabel(value))));
  const hasSaiSummary = rows.some((row) => row.some((value) => saiSummaryPattern.test(asText(value))));
  if (!hasEmployeeCodeLabel || !hasSaiSummary) return null;

  const dateHeader = findDateHeader(rows, periodInfo);
  const employeeHeaders = rows
    .map((row, rowIndex) => findSaiEmployeeHeader(row, rowIndex))
    .filter(Boolean);
  if (employeeHeaders.length === 0) {
    throw new Error('SAI ASIAN layout was recognized, but employee IDs could not be read from the employee header rows.');
  }

  const minDateColumn = Math.min(...dateHeader.columns.map(({ column }) => column));
  const employees = [];
  const records = [];
  const errors = [];
  const warnings = [];
  const summaryMismatches = [];
  const departmentRow = rows.find((row) => row.some((value) => /^department\s*:?$/i.test(normalizeLabel(value))));
  const sharedDepartment = departmentRow
    ? findSaiMetadata(departmentRow, /^department\s*:?$/i)?.value || ''
    : '';

  employeeHeaders.forEach((header, employeeIndex) => {
    const endRow = employeeHeaders[employeeIndex + 1]?.rowIndex ?? rows.length;
    const employee = {
      employeeId: header.employeeId,
      name: header.name,
      department: sharedDepartment,
      summary: parseSaiSummary(rows, header.rowIndex, endRow) || {},
    };
    if (!employee.name) warnings.push({ employeeId: employee.employeeId, message: 'Employee name was not found in the employee header.' });
    if (!Object.keys(employee.summary).length) warnings.push({ employeeId: employee.employeeId, message: 'Employee summary totals were not found.' });

    const fieldRows = new Map();
    for (let rowIndex = header.rowIndex; rowIndex < endRow; rowIndex += 1) {
      const label = cellLabel(rows[rowIndex] || [], minDateColumn);
      const field = propertyAliases.find(([, pattern]) => pattern.test(label));
      if (field) fieldRows.set(field[0], rowIndex);
    }

    employees.push(employee);
    const statusRowIndex = fieldRows.get('status');
    if (statusRowIndex === undefined) {
      warnings.push({ employeeId: employee.employeeId, message: 'Attendance status row was not found.' });
      return;
    }

    const valuesByField = new Map();
    for (const [fieldName, rowIndex] of fieldRows) valuesByField.set(fieldName, rows[rowIndex] || []);
    const employeeRecords = [];

    for (const { column, date } of dateHeader.columns) {
      const dateText = date.toISOString().slice(0, 10);
      const statusValue = valuesByField.get('status')?.[column];
      const rawStatus = asText(statusValue);
      const classification = classifyStatus(statusValue);
      if (!classification) {
        const message = isEmpty(statusValue)
          ? `Attendance status is missing for ${dateText}.`
          : `Unsupported attendance status: ${rawStatus}`;
        errors.push({ employeeId: employee.employeeId, date: dateText, message });
        employeeRecords.push({
          employeeId: employee.employeeId,
          employeeName: employee.name,
          department: employee.department,
          date: dateText,
          status: 'invalid',
          originalStatus: rawStatus,
          valid: false,
          error: message,
        });
        continue;
      }

      const fieldValue = (fieldName, duration = false) => formatClockOrDuration(
        valuesByField.get(fieldName)?.[column],
        { duration }
      );
      employeeRecords.push({
        employeeId: employee.employeeId,
        employeeName: employee.name,
        department: employee.department,
        date: dateText,
        status: classification.status,
        originalStatus: classification.originalStatus,
        shift: fieldValue('shift'),
        checkIn: fieldValue('checkIn'),
        checkOut: fieldValue('checkOut'),
        duration: fieldValue('duration', true),
        totalDuration: fieldValue('totalDuration', true),
        overtime: fieldValue('overtime', true),
        lateBy: fieldValue('lateBy', true),
        earlyBy: fieldValue('earlyBy', true),
        valid: true,
      });
    }

    records.push(...employeeRecords);
    const dailyPresent = employeeRecords.filter((record) => record.status === 'present').length;
    const dailyAbsent = employeeRecords.filter((record) => record.status === 'absent').length;
    for (const [field, daily] of [['present', dailyPresent], ['absent', dailyAbsent]]) {
      if (Number.isFinite(employee.summary[field]) && employee.summary[field] !== daily) {
        summaryMismatches.push({ employeeId: employee.employeeId, field, summary: employee.summary[field], daily });
      }
    }
  });

  const hasAllSummaryTotals = employees.length > 0
    && employees.every((employee) => Number.isFinite(employee.summary.present) && Number.isFinite(employee.summary.absent));
  const summaryTotals = hasAllSummaryTotals
    ? employees.reduce((totals, employee) => ({
      present: totals.present + employee.summary.present,
      absent: totals.absent + employee.summary.absent,
    }), { present: 0, absent: 0 })
    : null;
  const dailyTotals = {
    present: records.filter((record) => record.status === 'present').length,
    absent: records.filter((record) => record.status === 'absent').length,
  };
  if (summaryTotals) {
    for (const field of ['present', 'absent']) {
      if (summaryTotals[field] !== dailyTotals[field]) {
        summaryMismatches.push({ field: `total ${field}`, summary: summaryTotals[field], daily: dailyTotals[field] });
      }
    }
  }

  return {
    format: 'sai-asian-repeated-blocks',
    worksheet: sheetName,
    period: `${periodInfo.year}-${String(periodInfo.month).padStart(2, '0')}`,
    employees,
    records,
    errors,
    warnings,
    summaryMismatches,
    summaryTotals,
    dailyTotals,
  };
};

const parseGenericRepeatedBlockSheet = (rows, periodInfo, sheetName) => {
  let dateHeader;
  try {
    dateHeader = findDateHeader(rows, periodInfo);
  } catch {
    return null;
  }
  const employeeStarts = [];
  rows.forEach((row, rowIndex) => {
    if (parseEmployeeCodeAt(rows, rowIndex)) employeeStarts.push(rowIndex);
  });
  if (employeeStarts.length === 0) return null;

  const employees = [];
  const records = [];
  const errors = [];
  const warnings = [];
  const summaryMismatches = [];
  const minDateColumn = Math.min(...dateHeader.columns.map(({ column }) => column));

  employeeStarts.forEach((startRow, employeeIndex) => {
    const endRow = employeeStarts[employeeIndex + 1] ?? rows.length;
    const employeeId = parseEmployeeCodeAt(rows, startRow);
    const metadataEndRow = Math.min(endRow, startRow + 8);
    const nameValue = findValueAfterLabel(rows, startRow, metadataEndRow, [
      ['name', /^(employee\s*)?name$/i],
    ]);
    const departmentValue = findValueAfterLabel(rows, startRow, metadataEndRow, [
      ['department', /^(department|dept)$/i],
    ]);
    const employee = {
      employeeId: String(employeeId).trim(),
      name: asText(nameValue),
      department: asText(departmentValue),
      summary: {},
    };

    if (!employee.name) warnings.push({ employeeId: employee.employeeId, message: 'Employee name was not found.' });

    const fieldRows = new Map();
    const summaryRows = new Map();
    for (let rowIndex = startRow; rowIndex < endRow; rowIndex += 1) {
      const label = cellLabel(rows[rowIndex] || [], minDateColumn);
      const field = propertyAliases.find(([, pattern]) => pattern.test(label));
      const summary = summaryAliases.find(([, pattern]) => pattern.test(label));
      if (field) fieldRows.set(field[0], rowIndex);
      if (summary) summaryRows.set(summary[0], rowIndex);
    }

    for (const [summaryKey, rowIndex] of summaryRows) {
      const row = rows[rowIndex] || [];
      const labelColumn = row.findIndex((value) => summaryAliases.find(([, pattern]) => pattern.test(normalizeLabel(value))));
      const summaryValue = labelColumn >= 0
        ? row.slice(labelColumn + 1).find((value) => !isEmpty(value))
        : null;
      employee.summary[summaryKey] = summaryValue === null
        ? null
        : ['duration', 'overtime', 'lateBy', 'earlyBy'].includes(summaryKey)
          ? formatClockOrDuration(summaryValue, { duration: true })
          : Number(summaryValue);
    }

    employees.push(employee);
    const statusRowIndex = fieldRows.get('status');
    if (statusRowIndex === undefined) {
      warnings.push({ employeeId: employee.employeeId, message: 'Attendance status row was not found.' });
      return;
    }

    const valuesByField = new Map();
    for (const [fieldName, rowIndex] of fieldRows) valuesByField.set(fieldName, rows[rowIndex] || []);

    for (const { column, date } of dateHeader.columns) {
      const statusValue = valuesByField.get('status')?.[column];
      if (isEmpty(statusValue)) continue;
      const classification = classifyStatus(statusValue);
      if (!classification) {
        const error = {
          employeeId: employee.employeeId,
          date: date.toISOString().slice(0, 10),
          message: `Unsupported attendance status: ${asText(statusValue)}`,
        };
        errors.push(error);
        records.push({
          employeeId: employee.employeeId,
          employeeName: employee.name,
          department: employee.department,
          date: error.date,
          status: 'invalid',
          originalStatus: asText(statusValue),
          valid: false,
          error: error.message,
        });
        continue;
      }

      const fieldValue = (fieldName, duration = false) => formatClockOrDuration(
        valuesByField.get(fieldName)?.[column],
        { duration }
      );
      records.push({
        employeeId: employee.employeeId,
        employeeName: employee.name,
        department: employee.department,
        date: date.toISOString().slice(0, 10),
        status: classification.status,
        originalStatus: classification.originalStatus,
        shift: fieldValue('shift'),
        checkIn: fieldValue('checkIn'),
        checkOut: fieldValue('checkOut'),
        duration: fieldValue('duration', true),
        totalDuration: fieldValue('totalDuration', true),
        overtime: fieldValue('overtime', true),
        lateBy: fieldValue('lateBy', true),
        earlyBy: fieldValue('earlyBy', true),
        valid: true,
      });
    }

    const dailyPresent = records.filter((record) => record.employeeId === employee.employeeId && record.status === 'present').length;
    const dailyAbsent = records.filter((record) => record.employeeId === employee.employeeId && record.status === 'absent').length;
    if (Number.isFinite(employee.summary.present) && employee.summary.present !== dailyPresent) {
      summaryMismatches.push({ employeeId: employee.employeeId, field: 'present', summary: employee.summary.present, daily: dailyPresent });
    }
    if (Number.isFinite(employee.summary.absent) && employee.summary.absent !== dailyAbsent) {
      summaryMismatches.push({ employeeId: employee.employeeId, field: 'absent', summary: employee.summary.absent, daily: dailyAbsent });
    }
  });

  return {
    format: 'repeated-employee-blocks',
    worksheet: sheetName,
    period: `${periodInfo.year}-${String(periodInfo.month).padStart(2, '0')}`,
    employees,
    records,
    errors,
    warnings,
    summaryMismatches,
  };
};

export const parseAttendanceWorkbook = async (buffer, { period } = {}) => {
  parsePeriod(period);
  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true, dense: true, sheetRows: 5000 });
  } catch (error) {
    throw new Error(`Could not read the Excel workbook: ${error.message}`);
  }

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (worksheet['!ref']) {
      const range = XLSX.utils.decode_range(worksheet['!ref']);
      if (range.e.r >= 5000 || range.e.c >= 1000) {
        throw new Error('The worksheet exceeds the supported dimensions (5,000 rows by 1,000 columns).');
      }
    }
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true, defval: null });
    const reportPeriod = findSaiReportPeriod(rows);
    const detectedPeriod = reportPeriod
      ? `${reportPeriod.year}-${String(reportPeriod.month).padStart(2, '0')}`
      : detectPeriodFromDateColumns(rows);
    const periodInfo = parsePeriod(detectedPeriod || period);
    const saiParsed = parseSaiAsianSheet(rows, periodInfo, sheetName);
    if (saiParsed) return saiParsed;
    const genericParsed = parseGenericRepeatedBlockSheet(rows, periodInfo, sheetName);
    if (genericParsed) return genericParsed;
  }

  throw new Error('No supported attendance layout was detected. Expected date columns and repeated employee blocks with an Employee Code or Employee ID field.');
};
