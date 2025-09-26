import { Router } from 'express';
import { sbAdmin } from '../supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const r = Router();

// Crear cuenta bancaria (Admin)
r.post('/', requireAuth, requireRole('Administrador'), async (req, res) => {
  const { id_municipalidad, nombre_cuenta, tipo_cuenta, fecha_apertura, descripcion } = req.body;
  const { error } = await sbAdmin.from('cuenta_bancaria').insert({ id_municipalidad, nombre_cuenta, tipo_cuenta, fecha_apertura, descripcion });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

// Listar cuentas por municipalidad (cualquiera autenticado que tenga permiso)
r.get('/', requireAuth, async (req, res) => {
  const { id_municipalidad } = req.query;
  const { data, error } = await sbAdmin.from('cuenta_bancaria').select('*').eq('id_municipalidad', id_municipalidad);
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

export default r;
