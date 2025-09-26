import { sbAdmin } from '../supabase.js';

export async function generateCoverReport({ id_cuenta, periodo_inicio, periodo_fin, acumulaErrores }) {
  // ejemplo básico: saldo, conteo de estados y bolas de nieve (no saneados)
  const { data: movs } = await sbAdmin
    .from('conciliacion_movimiento_detalle')
    .select('estado, monto_conciliado, monto_discrepancia')
    .gte('fecha_conciliacion', periodo_inicio)
    .lte('fecha_conciliacion', periodo_fin)
    .in('estado', ['Verde','Naranjo','Blanco']);

  const resumen = { verdes: 0, naranjo: 0, blancos: 0, discrepancias: 0 };
  for (const m of (movs || [])) {
    if (m.estado === 'Verde') resumen.verdes++;
    if (m.estado === 'Naranjo') resumen.naranjo++;
    if (m.estado === 'Blanco') resumen.blancos++;
    if (m.monto_discrepancia) resumen.discrepancias += Number(m.monto_discrepancia);
  }

  const payload = {
    periodo_inicio, periodo_fin,
    resumen,
    acumula_errores_anteriores: !!acumulaErrores
  };

  await sbAdmin.from('reporte_generado').insert({
    id_cuenta,
    id_usuario_generador: null, // opcional
    fecha_generacion: new Date().toISOString(),
    tipo_reporte: 'ResumenMensual',
    periodo_inicio, periodo_fin,
    saldo_bancario_cierre: null,
    datos_json: payload,
    acumula_errores_anteriores: !!acumulaErrores
  });

  return payload;
}
