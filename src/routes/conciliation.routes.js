import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { runConciliation } from '../services/conciliation.service.js';

const r = Router();

// Ejecutar conciliación (por cuenta y rango de fechas)
r.post('/run', requireAuth, async (req, res) => {
  try {
    const { id_cuenta, id_municipalidad, desde, hasta } = req.body;
    const out = await runConciliation({
      id_cuenta: Number(id_cuenta),
      id_municipalidad: Number(id_municipalidad),
      desde, hasta,
      usuario_id: req.user.id
    });
    res.json(out);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Match manual (forzar conciliación específica)
r.post('/manual', requireAuth, async (req, res) => {
  const { id_cartola_banco_movimiento, tipo_origen_match, id_origen_match_referencia, monto_conciliado, observaciones } = req.body;
  const payload = {
    id_cartola_banco_movimiento,
    tipo_origen_match,
    id_origen_match_referencia,
    monto_conciliado,
    fecha_conciliacion: new Date().toISOString(),
    estado: 'Verde',
    tipo_discrepancia: null,
    monto_discrepancia: 0,
    observaciones: observaciones || 'Match manual confirmado',
    id_usuario_concilia: req.user.id,
    match_manual_confirmado: true
  };
  const { error } = await req.app.locals.sb.from('conciliacion_movimiento_detalle').insert(payload);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default r;
