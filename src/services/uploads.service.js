import { sbAdmin } from '../supabase.js';
import { parseFile } from '../utils/parse.js';
import { normalizeLibroCaja, normalizeCartolaBancaria, normalizeTransbank, normalizeLibroMayor } from '../utils/normalize.js';
import crypto from 'node:crypto';

export async function handleUpload({ buffer, filename, tipo, id_municipalidad, id_cuenta, userId }) {
  const rows = parseFile(buffer, filename);
  if (!rows.length) return { inserted: 0 };

  // hash para detectar duplicidad
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');

  const meta = {
    id_usuario: userId,
    id_cuenta: id_cuenta ?? null,
    tipo_archivo: tipo,
    nombre_archivo_original: filename,
    fecha_carga: new Date().toISOString(),
    hash_contenido: hash,
    estado_procesamiento: 'Cargado'
  };
  await sbAdmin.from('archivo_cargado').insert(meta);

  let table = null;
  let data = [];

  if (tipo === 'LibroCaja') {
    table = 'libro_caja';
    data = rows.map(normalizeLibroCaja).map(r => ({ ...r, id_municipalidad }));
  } else if (tipo === 'CartolaBancaria') {
    table = 'cartola_bancaria';
    data = rows.map(normalizeCartolaBancaria).map(r => ({ ...r, id_cuenta }));
  } else if (tipo === 'CartolaTransbank') {
    table = 'cartola_transbank';
    data = rows.map(normalizeTransbank).map(r => ({ ...r, id_municipalidad }));
  } else if (tipo === 'LibroMayor') {
    table = 'libro_mayor';
    data = rows.map(normalizeLibroMayor).map(r => ({ ...r, id_cuenta }));
  } else {
    throw new Error('Tipo de archivo no soportado');
  }

  const { error } = await sbAdmin.from(table).insert(data, { returning: 'minimal' });
  if (error) throw error;

  await sbAdmin.from('archivo_cargado')
    .update({ estado_procesamiento: 'Procesado' })
    .eq('hash_contenido', hash);

  return { inserted: data.length };
}
