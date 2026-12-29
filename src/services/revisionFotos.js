import api from './api';

// «Revisar fotos»: boletas pendientes con la lectura de su foto. Quien revisa siempre decide; para deshacer se usa reabrirBoletas (services/revision.js).

// Pendientes por local y por grupo: { locales: [{ id, nombre, pendientes, monto, porGrupo }], total, ultimaLectura, lecturaActiva }.
export async function obtenerResumenFotos() {
  const { data } = await api.get('/gastos/revision-fotos/resumen', { timeout: 60000 });
  return data;
}

// Boletas de un grupo (lista, problema, mano, ver, sin_leer), de a `limite`. Devuelve { documentos, total, monto, motivos }.
export async function listarBoletasFotos({ locales, grupo, pagina = 0, limite }) {
  const { data } = await api.get('/gastos/revision-fotos', { params: { locales, grupo, pagina, limite }, timeout: 60000 });
  return data;
}

// documentos: [{ id, version }] (la versión que vio la persona: si la boleta cambió después, no se decide y vuelve en `omitidos`).
export async function decidirBoletasFotos({ decision, motivo, documentos }) {
  const { data } = await api.post('/gastos/revision-fotos/decidir', { decision, motivo, documentos }, { timeout: 60000 });
  return data;
}
