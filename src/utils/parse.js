import xlsx from 'xlsx';
import { parse as parseCsv } from 'csv-parse/sync';

// Detecta por extensión / buffer y devuelve registros planos
export function parseFile(buffer, filename) {
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const wb = xlsx.read(buffer, { type: 'buffer' });
    const sheet = wb.SheetNames[0];
    return xlsx.utils.sheet_to_json(wb.Sheets[sheet], { defval: null, raw: false });
  }
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const rows = parseCsv(buffer.toString('utf8'), { columns: true, skip_empty_lines: true, trim: true });
    return rows;
  }
  // fallback: intenta JSON
  try { return JSON.parse(buffer.toString('utf8')); } catch { /* noop */ }
  return [];
}
