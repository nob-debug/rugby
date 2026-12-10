/**
 * Serializador CSV compatible con Excel (UTF-8 con BOM) y protección contra inyección de fórmulas.
 */

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Protección contra CSV formula injection (=, +, -, @ al inicio)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  // BOM UTF-8 para que Excel abra acentos y eñes correctamente
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

module.exports = {
  toCsv,
};
