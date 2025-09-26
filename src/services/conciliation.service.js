import { sbAdmin } from '../supabase.js';
import { groupTransbankByAbono, matchDepositos, matchEgresos } from '../utils/match.js';

// Ejecuta conciliación para rango de fechas y una cuenta
export async function runConciliation({ id_cuenta, id_municipalidad, desde, hasta, usuario_id }) {
  // 1) Trae datos
  const [{ data: cartola }, { data: transbank }, { data: caja }, { data: mayor }] = await Promise.all([
    sbAdmin.from('cartola_bancaria')
      .select('*')
      .eq('id_cuenta', id_cuenta)
      .gte('fecha_contable', desde)
      .lte('fecha_contable', hasta),
    sbAdmin.from('cartola_transbank')
      .select('*')
      .eq('id_municipalidad', id_municipalidad)
      .gte('fecha_abono', desde)
      .lte('fecha_abono', hasta),
    sbAdmin.from('libro_caja')
      .select('*')
      .eq('id_municipalidad', id_municipalidad)
      .gte('fecha_movimiento', desde)
      .lte('fecha_movimiento', hasta),
    sbAdmin.from('libro_mayor')
      .select('*')
      .eq('id_cuenta', id_cuenta)
      .gte('fecha_movimiento', desde)
      .lte('fecha_movimiento', hasta),
  ]);

  const cartolaDepositos = (cartola || []).filter(c => c.tipo_movimiento === 'Deposito');
  const cartolaCargos    = (cartola || []).filter(c => c.tipo_movimiento === 'Cargo');

  const transbankSumas = groupTransbankByAbono(transbank || []);
  const cajaTarjetas   = (caja || []).filter(c => ['debito','débito','credito','crédito','tarjeta','visa','mastercard'].includes((c.forma_pago||'').toLowerCase()));

  const mayorByTransfer = groupByTransfer(mayor || []);

  // 2) Matches
  const dep = matchDepositos({ cartolaDepositos, transbankSumas, libroCajaTarjetas: cajaTarjetas });
  const eg  = matchEgresos({ cartolaCargos, mayorByTransfer });

  // 3) Persistir resultados en conciliacion_movimiento_detalle
  const toInsert = [];
  for (const m of dep.matches) {
    toInsert.push({
      id_cartola_banco_movimiento: m.dep.id_cartola_banco_movimiento,
      tipo_origen_match: 'TransbankTotal',
      id_origen_match_referencia: null, // (opcional: id de agregación virtual)
      monto_conciliado: m.dep.monto,
      fecha_conciliacion: new Date().toISOString(),
      estado: m.estado,
      tipo_discrepancia: m.estado === 'Naranjo' ? 'NoEncontrado' : null,
      monto_discrepancia: m.estado === 'Naranjo' ? m.dep.monto : null,
      observaciones: m.motivo,
      id_usuario_concilia: usuario_id,
      match_manual_confirmado: false
    });
  }
  for (const nm of dep.noMatch) {
    toInsert.push({
      id_cartola_banco_movimiento: nm.dep.id_cartola_banco_movimiento,
      tipo_origen_match: 'DepositoDirecto',
      id_origen_match_referencia: null,
      monto_conciliado: 0,
      fecha_conciliacion: new Date().toISOString(),
      estado: 'Blanco',
      tipo_discrepancia: 'NoEncontrado',
      monto_discrepancia: nm.dep.monto,
      observaciones: nm.motivo,
      id_usuario_concilia: usuario_id,
      match_manual_confirmado: false
    });
  }
  for (const m of eg.matches) {
    toInsert.push({
      id_cartola_banco_movimiento: m.cargo.id_cartola_banco_movimiento,
      tipo_origen_match: 'LibroMayorEgreso',
      id_origen_match_referencia: null,
      monto_conciliado: m.cargo.monto,
      fecha_conciliacion: new Date().toISOString(),
      estado: 'Verde',
      tipo_discrepancia: null,
      monto_discrepancia: null,
      observaciones: null,
      id_usuario_concilia: usuario_id,
      match_manual_confirmado: false
    });
  }
  for (const nm of eg.noMatch) {
    toInsert.push({
      id_cartola_banco_movimiento: nm.cargo.id_cartola_banco_movimiento,
      tipo_origen_match: 'LibroMayorEgreso',
      id_origen_match_referencia: null,
      monto_conciliado: 0,
      fecha_conciliacion: new Date().toISOString(),
      estado: 'Blanco',
      tipo_discrepancia: 'NoEncontrado',
      monto_discrepancia: nm.cargo.monto,
      observaciones: nm.motivo,
      id_usuario_concilia: usuario_id,
      match_manual_confirmado: false
    });
  }

  if (toInsert.length) {
    const { error } = await sbAdmin.from('conciliacion_movimiento_detalle').insert(toInsert, { returning: 'minimal' });
    if (error) throw error;
  }

  return {
    resumen: {
      depositos: { verdes: dep.matches.filter(x=>x.estado==='Verde').length, naranjo: dep.matches.filter(x=>x.estado==='Naranjo').length, blancos: dep.noMatch.length },
      egresos:   { verdes: eg.matches.length, blancos: eg.noMatch.length }
    }
  };
}

function groupByTransfer(mayor) {
  const map = new Map();
  for (const m of mayor) {
    const k = m.numero_transfer || 'SIN_TRANSFER';
    const prev = map.get(k) || 0;
    map.set(k, prev + Number(m.monto));
  }
  return Array.from(map, ([numero_transfer, total]) => ({ numero_transfer, total }));
}
