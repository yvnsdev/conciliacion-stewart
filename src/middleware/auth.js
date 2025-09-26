import { sbPublic, sbAdmin } from '../supabase.js';

const BYPASS = process.env.ALLOW_DEV_NOAUTH === 'true';

/**
 * Auth:
 * - Normal: valida JWT de Supabase (Authorization: Bearer <access_token>)
 * - Bypass (dev): si ALLOW_DEV_NOAUTH=true, no exige token y simula un usuario.
 *   Puedes sobreescribir con headers opcionales:
 *   - X-Dev-User-Id: id simulado (por defecto: dev-user)
 *   - X-Dev-User-Email: email simulado (por defecto: dev@example.com)
 *   - X-Dev-Role: rol simulado (por defecto: Administrador) → usado por requireRole
 */
export async function requireAuth(req, res, next) {
  try {
    if (BYPASS) {
      req.user = {
        id: req.get('X-Dev-User-Id') || 'dev-user',
        email: req.get('X-Dev-User-Email') || 'dev@example.com',
      };
      req.devRole = req.get('X-Dev-Role') || 'Administrador';
      req.isDevBypass = true;
      return next();
    }

    const hdr = req.get('Authorization') || '';
    const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No token' });

    const { data, error } = await sbPublic.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'Invalid token' });

    req.user = { id: data.user.id, email: data.user.email };
    next();
  } catch (e) {
    res.status(500).json({ error: 'Auth error', detail: e.message });
  }
}

// Roles esperados: 'Administrador' | 'Profesional' (ajústalo a tus tablas)
export function requireRole(role) {
  return async (req, res, next) => {
    try {
      // En bypass, acepta todo y usa el rol simulado
      if (BYPASS) {
        if (!role || req.devRole === role) return next();
        return res.status(403).json({ error: `Permiso insuficiente (dev-bypass como ${req.devRole})` });
      }

      const { data, error } = await sbAdmin
        .from('usuario')
        .select('id_usuario, rol')
        .eq('auth_uid', req.user.id)
        .single();
      if (error) return res.status(403).json({ error: 'Usuario no registrado' });
      if (role && data.rol !== role) return res.status(403).json({ error: 'Permiso insuficiente' });

      req.appUser = data;
      next();
    } catch (e) {
      res.status(500).json({ error: 'Auth role error', detail: e.message });
    }
  };
}

