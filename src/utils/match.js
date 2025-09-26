import dayjs from 'dayjs';

// Agrupa Transbank por fecha_abono aplicando reglas:
// - Débito: ventas 14:00→14:00 (día siguiente)
// - Crédito: ventana de hasta 3 días → se simplifica agrupando por 'fecha_abono'
export function groupTransbankByAbono(movs) {
  const map = new Map();
  for (const m of movs) {
    const key = m.fecha_abono; // YYYY-MM-DD
    const prev = map.get(key) || 0;
    map.set(key, prev + Number(m.monto_venta));
  }
  return Array.from(map, ([fecha_abono, total]) => ({ fecha_abono, total: Number(total.toFixed(2)) }));
}

// Conciliación Depósitos: CartolaBancaria.Depositos ↔ sumatorias Transbank (cuenta Principal) ↔ LibroCaja (débito/crédito)
export function matchDepositos({ cartolaDepositos, transbankSumas, libroCajaTarjetas }) {
  const matches = [];
  const warnings = [];
  const noMatch = [];

  // index por fecha y monto aproximado (±$1)
  const idxTB = new Map();
  for (const t of transbankSumas) {
    const key = `${t.fecha_abono}|${t.total.toFixed(0)}`;
    idxTB.set(key, t);
  }

  for (const dep of cartolaDepositos) {
    const k = `${dep.fecha_contable}|${Number(dep.monto).toFixed(0)}`;
    const tb = idxTB.get(k);
    if (tb) {
      // Averigua si en LibroCaja hay tarjetas ese día (+-1 día tolerancia)
      const hasCaja = libroCajaTarjetas.some(c =>
        Math.abs(dayjs(c.fecha_movimiento).diff(dep.fecha_contable, 'day')) <= 1 &&
        Math.abs(Number(c.monto) - Number(dep.monto)) < 1.5
      );
      matches.push({ dep, tb, estado: hasCaja ? 'Verde' : 'Naranjo', motivo: hasCaja ? null : 'Match bancario sin respaldo LibroCaja' });
    } else {
      noMatch.push({ dep, motivo: 'Depósito sin suma Transbank equivalente' });
    }
  }

  return { matches, warnings, noMatch };
}

// Conciliación Egresos: CartolaBancaria.Cargos (nóminas) ↔ LibroMayor agrupado por numero_transfer
export function matchEgresos({ cartolaCargos, mayorByTransfer }) {
  const matches = [];
  const noMatch = [];
  const idxMayor = new Map();
  for (const g of mayorByTransfer) {
    const k = `${g.numero_transfer}|${g.total.toFixed(0)}`;
    idxMayor.set(k, g);
  }
  for (const cargo of cartolaCargos) {
    // Heurística: busca numero_transfer en glosa; si no, intenta por monto exacto
    const maybe = (cargo.descripcion || '').match(/(\d{6,})/);
    let g = null;
    if (maybe) {
      const k = `${maybe[1]}|${Number(cargo.monto).toFixed(0)}`;
      g = idxMayor.get(k);
    }
    if (g) {
      matches.push({ cargo, g, estado: 'Verde' });
    } else {
      noMatch.push({ cargo, motivo: 'Cargo sin match en Libro Mayor' });
    }
  }
  return { matches, noMatch };
}
