import dayjs from 'dayjs';

// Limpia montos "1.234,56" / "1,234.56" → Decimal string "1234.56"
export function toDecimalString(value) {
  if (value == null) return null;
  const s = String(value).replace(/\s+/g, '');
  // Heurística local (muchas cartolas chilenas usan punto miles y coma decimal)
  const c = s.replace(/\./g, '').replace(',', '.');
  const num = Number(c);
  return Number.isFinite(num) ? num.toFixed(2) : null;
}

// Normalizadores por tipo:
export function normalizeLibroCaja(row) {
  return {
    fecha_movimiento: dayjs(row.fecha || row['Fecha'] || row['FECHA']).format('YYYY-MM-DD'),
    numero_caja: String(row.caja || row['Caja'] || row['N° Caja'] || 'GEN'),
    forma_pago: String(row.forma_pago || row['Forma Pago'] || row['FP'] || '').trim(),
    monto: toDecimalString(row.monto || row['Monto'] || row['IMPORTE']),
    descripcion_original: row.descripcion || row['Descripción'] || row['Glosa'] || null
  };
}

export function normalizeCartolaBancaria(row) {
  return {
    numero_cartola: String(row.cartola || row['N° Cartola'] || row['CARTOLA'] || '0'),
    fecha_contable: dayjs(row.fecha_contable || row['Fecha'] || row['FECHA']).format('YYYY-MM-DD'),
    fecha_operacion: row.fecha_operacion ? dayjs(row.fecha_operacion).format('YYYY-MM-DD') : null,
    tipo_movimiento: guessTipo(row), // 'Deposito' | 'Cargo'
    monto: toDecimalString(row.monto || row['Monto'] || row['CARGO/ABONO']),
    descripcion: row.glosa || row['Glosa'] || row['Detalle'] || null,
    codigo_verificador_cartola: row.codigo_verificador || row['COD_VER'] || null
  };
}

export function normalizeTransbank(row) {
  return {
    fecha_venta: dayjs(row.fecha_venta || row['Fecha Venta'] || `${row['Fecha']} ${row['Hora']}`).toISOString(),
    pos_identificador: String(row.POS || row['Terminal'] || row['POST'] || '').trim(),
    tipo_venta: String(row.tipo || row['Tipo'] || row['Producto'] || '').trim(),
    monto_venta: toDecimalString(row.monto || row['Monto'] || row['Importe']),
    fecha_abono: dayjs(row.fecha_abono || row['Fecha Abono']).format('YYYY-MM-DD')
  };
}

export function normalizeLibroMayor(row) {
  return {
    fecha_movimiento: dayjs(row.fecha || row['Fecha']).format('YYYY-MM-DD'),
    numero_transfer: String(row.transfer || row['N° Transfer'] || row['NUM_TRANSFER'] || '').trim(),
    monto: toDecimalString(row.monto || row['Monto'] || row['IMPORTE']),
    descripcion: row.glosa || row['Glosa'] || row['Detalle'] || null,
    decreto_pago: row.decreto || row['Decreto'] || null
  };
}

function guessTipo(row) {
  const desc = String(row.glosa || row['Glosa'] || '').toLowerCase();
  if (desc.includes('abono') || desc.includes('dep') || desc.includes('deposito')) return 'Deposito';
  if (desc.includes('cargo') || desc.includes('pago') || desc.includes('traspaso')) return 'Cargo';
  // fallback por signo
  const m = Number(String(row.monto || row['Monto']).replace(/\./g,'').replace(',','.'));
  return m >= 0 ? 'Deposito' : 'Cargo';
}
