/* Frontend de pruebas para el backend de conciliación */
const $ = (sel) => document.querySelector(sel);
const out = $("#output");

function log(msg, level = "info") {
  const lvl = $("#logLevel").value || "info";
  if (lvl === "silent") return;
  if (lvl === "debug" || level === "info") {
    out.textContent = `${msg}\n\n${out.textContent}`;
  }
}

function showJSON(title, data) {
  const pretty = JSON.stringify(data, null, 2);
  out.textContent = `${title}\n${pretty}\n\n${out.textContent}`;
}

function getBase() {
  const u = $("#baseUrl").value.trim();
  return u.replace(/\/+$/, "");
}

function authHeader() {
  const t = $("#authToken").value.trim();
  return t ? { "Authorization": `Bearer ${t}` } : {};
}

async function getJSON(path, options = {}) {
  const url = `${getBase()}${path}`;
  const headers = { "Content-Type": "application/json", ...authHeader(), ...(options.headers||{}) };
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) throw { status: res.status, data };
  return data;
}

async function postJSON(path, body) {
  return getJSON(path, { method: "POST", body: JSON.stringify(body) });
}

async function upload(tipo, file, extra = {}) {
  const url = `${getBase()}/uploads/${encodeURIComponent(tipo)}`;
  const fd = new FormData();
  fd.append("file", file);
  if (extra.id_municipalidad) fd.append("id_municipalidad", extra.id_municipalidad);
  if (extra.id_cuenta) fd.append("id_cuenta", extra.id_cuenta);

  const res = await fetch(url, { method: "POST", headers: { ...authHeader() }, body: fd });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) throw { status: res.status, data };
  return data;
}

// UI handlers
$("#pingBtn").addEventListener("click", async () => {
  try {
    const data = await getJSON("/health", { method: "GET" });
    showJSON("✓ /health", data);
  } catch (e) {
    showJSON("✗ /health (error)", e);
  }
});

$("#uploadBtn").addEventListener("click", async () => {
  const tipo = $("#tipoArchivo").value;
  const file = $("#archivo").files[0];
  if (!file) return alert("Selecciona un archivo");
  const idMunicipalidad = $("#idMunicipalidad").value;
  const idCuenta = $("#idCuenta").value;
  try {
    const resp = await upload(tipo, file, {
      id_municipalidad: idMunicipalidad || undefined,
      id_cuenta: idCuenta || undefined
    });
    showJSON(`✓ Upload ${tipo}`, resp);
  } catch (e) {
    showJSON(`✗ Upload ${tipo} (error)`, e);
  }
});

$("#runConcBtn").addEventListener("click", async () => {
  const idCuenta = Number($("#idCuenta").value);
  const idMunicipalidad = Number($("#idMunicipalidad").value);
  const desde = $("#desde").value;
  const hasta = $("#hasta").value;

  if (!idCuenta || !idMunicipalidad || !desde || !hasta) {
    return alert("Completa: ID Cuenta, ID Municipalidad, Desde y Hasta.");
  }
  try {
    const data = await postJSON("/conciliation/run", { id_cuenta: idCuenta, id_municipalidad: idMunicipalidad, desde, hasta });
    showJSON("✓ Conciliación", data);
  } catch (e) {
    showJSON("✗ Conciliación (error)", e);
  }
});

$("#genRepBtn").addEventListener("click", async () => {
  const idCuenta = Number($("#idCuenta").value);
  const inicio = $("#repInicio").value;
  const fin = $("#repFin").value;
  const acum = $("#repAcum").checked;
  if (!idCuenta || !inicio || !fin) return alert("Completa: ID Cuenta, Periodo inicio y fin.");

  try {
    const data = await postJSON("/reports/cover", { id_cuenta: idCuenta, periodo_inicio: inicio, periodo_fin: fin, acumulaErrores: !!acum });
    showJSON("✓ Reporte Portada", data);
  } catch (e) {
    showJSON("✗ Reporte (error)", e);
  }
});
