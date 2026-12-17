import api from './api';

// Cruce de los gastos de la web con el presupuesto (hoja GASTOS del Excel). El navegador lee el Excel; el servidor hace el cruce.

export async function obtenerResumen(mes) {
  const { data } = await api.get('/conciliacion/resumen', { params: { mes } });
  return data;
}

export async function obtenerLocal(localId, mes) {
  const { data } = await api.get(`/conciliacion/local/${localId}`, { params: { mes } });
  return data;
}

// Detalle del local con las filas del Excel cargado (`planilla`), para armar la planilla de resultado.
export async function obtenerLocalConPlanilla(localId, mes) {
  const { data } = await api.get(`/conciliacion/local/${localId}`, { params: { mes, planilla: 1 } });
  return data;
}

// Borra los datos del presupuesto cargado (de un local, o de todos los locales del usuario si no se indica `localId`).
// Con `incluirDecisiones` también borra las relaciones a mano y los «no aplica» de un gasto de ese mes. Los gastos de la web no se tocan.
export async function borrarPresupuesto({ mes, localId, incluirDecisiones }) {
  const { data } = await api.post('/conciliacion/limpiar', { mes, localId, incluirDecisiones }, { timeout: 30000 });
  return data;
}

// Envía las filas leídas del Excel y hace el cruce. `forzar` solo lo respeta el servidor para un MASTER con el mes cerrado.
export async function cargarPresupuesto({ mes, localId, filas, forzar }) {
  const { data } = await api.post('/conciliacion/cruzar', { mes, localId, filas, forzar }, { timeout: 60000 });
  return data;
}

// Relaciona a mano: `filas` del presupuesto (varias = una sola boleta) con `gastoIds` de la web.
export async function relacionar({ mes, localId, filas, gastoIds }) {
  const { data } = await api.post('/conciliacion/relacionar', { mes, localId, filas, gastoIds }, { timeout: 30000 });
  return data;
}

// Acepta varias sugerencias: pares = [{ fila, gastoIds }].
export async function relacionarVarios({ mes, localId, pares }) {
  const { data } = await api.post('/conciliacion/relacionar/varios', { mes, localId, pares }, { timeout: 30000 });
  return data;
}

// Quita la relación de una fila. `separar` (con las líneas) además impide que el cruce automático las vuelva a juntar.
export async function quitarRelacion({ mes, localId, fila, gastoIds, separar, deshacerSeparar }) {
  const { data } = await api.post('/conciliacion/relacionar/quitar', { mes, localId, fila, gastoIds, separar, deshacerSeparar }, { timeout: 30000 });
  return data;
}

// «No aplica» (no necesita boleta): tipo 'gasto' (una fila, solo ese mes) o 'cuenta' (toda la cuenta del local, todos los meses).
export async function marcarNoAplica({ mes, localId, tipo, fila, cuenta, quitar }) {
  const { data } = await api.post('/conciliacion/noaplica', { mes, localId, tipo, fila, cuenta, quitar }, { timeout: 30000 });
  return data;
}
