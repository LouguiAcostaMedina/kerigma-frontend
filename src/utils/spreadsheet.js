export function spreadsheetCell(value) {
  if (typeof value === 'string' && /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(value)) {
    return "'" + value;
  }
  return value;
}

export function spreadsheetRow(row) {
  return row.map(spreadsheetCell);
}

export function csvText(rows) {
  return rows.map(row => spreadsheetRow(row).map(value => {
    const text = value == null ? '' : String(value);
    return /[",;\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }).join(',')).join('\r\n');
}
