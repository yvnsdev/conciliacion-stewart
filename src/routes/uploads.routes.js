import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { handleUpload } from '../services/uploads.service.js';

const r = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// POST /uploads/:tipo (LibroCaja | CartolaBancaria | CartolaTransbank | LibroMayor)
r.post('/:tipo', requireAuth, upload.single('file'), async (req, res) => {
  try {
    const { tipo } = req.params;
    const { id_municipalidad, id_cuenta } = req.body;
    const out = await handleUpload({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      tipo,
      id_municipalidad: id_municipalidad ? Number(id_municipalidad) : null,
      id_cuenta: id_cuenta ? Number(id_cuenta) : null,
      userId: req.user.id
    });
    res.json(out);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default r;
