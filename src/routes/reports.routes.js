import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { generateCoverReport } from '../services/reports.service.js';

const r = Router();

r.post('/cover', requireAuth, async (req, res) => {
  const { id_cuenta, periodo_inicio, periodo_fin, acumulaErrores } = req.body;
  const out = await generateCoverReport({ id_cuenta, periodo_inicio, periodo_fin, acumulaErrores });
  res.json(out);
});

export default r;
