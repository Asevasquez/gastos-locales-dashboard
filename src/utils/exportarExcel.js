import * as XLSX from 'xlsx';
import { MESES_ES, formatearFechaGasto, formatearFechaHora } from './fechas';
import { ETIQUETA_ACCION, ETIQUETA_ESTADO, estadoDe, fechaModificacion, fueModificado, motivoRechazoAnterior, vecesRechazado } from './revision';

const ETIQUETA_MEDIO_PAGO = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  EFECTIVO_FLUJO: 'Efectivo flujo'
};

// Exporta en el formato de la planilla de referencia: ID LOCAL, NOMBRE LOCAL, FECHA, ITEM, DETALLE
// (cantidad + unidad - motivo, ej. "5 KG - Se acabó el arroz"), MONTO, ESTATUS, ESTE MES, RATIO, CUENTA CONTABLE, MES, MEDIO DE PAGO. ESTATUS/ESTE MES quedan en blanco:
// no hay con qué llenarlas de forma confiable desde el sistema. ID LOCAL es el "Código externo" del
// local (se edita en la pantalla Locales); queda vacío para los locales que no tengan uno cargado.
// FOLIO y CORRELATIVO van al final, para no mover las columnas de la planilla. FOLIO es el número impreso en la
// boleta o factura (varios productos de una misma boleta repiten el mismo folio); queda vacío en los gastos
// anteriores a los folios. CORRELATIVO es el número que asigna el sistema a cada documento (1, 2, 3…): todos los
// productos de una misma boleta comparten el mismo, y no se reutiliza aunque se elimine un gasto.
// ESTADO (al final) es el resultado de la revisión: Pendiente, Aprobado o Rechazado; le siguen el motivo del rechazo (si
// está rechazado), quién revisó y cuándo. Después, el rastro de las modificaciones: MODIFICADO (Sí / No: si la boleta se corrigió
// después de subirla), cuándo, cuántas veces se rechazó y el motivo del último rechazo. Así un gasto corregido y luego aprobado
// se distingue de uno que nunca se tocó, aunque ambos digan "Aprobado" en ESTADO.
function filaGasto(g) {
  const fecha = new Date(g.fecha);
  return {
      'ID LOCAL': g.local?.codigoExterno || '',
      'NOMBRE LOCAL': g.local?.nombre || '',
      FECHA: formatearFechaGasto(g.fecha),
      ITEM: g.productoNombre,
      DETALLE: `${g.cantidad} ${g.unidadMedida} - ${g.motivo}`,
      MONTO: g.monto,
      ESTATUS: '',
      'ESTE MES': '',
      RATIO: g.categoria,
      'CUENTA CONTABLE': g.cuentaContable,
      MES: MESES_ES[fecha.getUTCMonth()],
      'MEDIO DE PAGO': ETIQUETA_MEDIO_PAGO[g.medioPago] || g.medioPago,
      // como texto: así Excel conserva los ceros a la izquierda ("001234")
      FOLIO: g.folio ? String(g.folio) : '',
      // como número: así Excel lo ordena y suma bien
      CORRELATIVO: g.numeroDocumento == null ? '' : g.numeroDocumento,
      // Pendiente / Aprobado / Rechazado (ESTATUS sigue en blanco, como en la planilla de referencia)
      ESTADO: ETIQUETA_ESTADO[estadoDe(g)],
      'MOTIVO RECHAZO': estadoDe(g) === 'RECHAZADO' ? g.motivoRechazo || '' : '',
      'REVISADO POR': g.revisadoPor?.nombre || '',
      'FECHA REVISION': g.revisadoEn ? formatearFechaHora(g.revisadoEn) : '',
      MODIFICADO: fueModificado(g) ? 'Sí' : 'No',
      'FECHA MODIFICACION': fechaModificacion(g) ? formatearFechaHora(fechaModificacion(g)) : '',
      'VECES RECHAZADO': vecesRechazado(g),
      'MOTIVO RECHAZO ANTERIOR': motivoRechazoAnterior(g)
    };
}

// Segunda hoja (solo para quien ve el cruce con el presupuesto: analista y MASTER): los gastos de la web que no están en el presupuesto
// del local y mes. Solo cuenta lo ya cruzado: un gasto de un local o mes cuyo presupuesto aún no se cargó no se sabe si está o no.
const fueraDelPresupuesto = (g) => g.conciliacion && g.conciliacion.estado === 'NO_ESTA';

export function exportarGastosExcel(gastos, nombreArchivo, { incluirFueraDelPresupuesto = false } = {}) {
  const filas = gastos.map(filaGasto);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas), 'Gastos');
  if (incluirFueraDelPresupuesto) {
    // con los mismos encabezados que la primera hoja, aunque no haya ninguno
    const fuera = gastos.filter(fueraDelPresupuesto).map(filaGasto);
    const encabezados = filas.length > 0 ? Object.keys(filas[0]) : undefined;
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(fuera, { header: encabezados }), 'Fuera del presupuesto');
  }
  XLSX.writeFile(libro, `${nombreArchivo}.xlsx`);
}

// Exporta el historial de eventos (subido, eliminado, aprobado, rechazado, corregido, reabierto), uno por fila, con quién lo
// hizo, cuándo y por qué.
export function exportarHistorialExcel(eventos, nombreArchivo) {
  const filas = eventos.map((e) => {
    const g = e.gasto || {};
    return {
      'FECHA EVENTO': formatearFechaHora(e.fechaEvento),
      ACCION: ETIQUETA_ACCION[e.accion] || e.accion,
      LOCAL: e.localNombre || '',
      CORRELATIVO: g.numeroDocumento == null ? '' : g.numeroDocumento,
      FOLIO: g.folio ? String(g.folio) : '',
      ITEM: g.productoNombre || '',
      DETALLE: g.cantidad == null ? '' : `${g.cantidad} ${g.unidadMedida} - ${g.motivo}`,
      MONTO: g.monto == null ? '' : g.monto,
      'MEDIO DE PAGO': ETIQUETA_MEDIO_PAGO[g.medioPago] || g.medioPago || '',
      'FECHA GASTO': g.fecha ? formatearFechaGasto(g.fecha) : '',
      'SUBIDO POR': g.subidoPor?.nombre || '',
      'REALIZADO POR': e.realizadoPor?.nombre || '',
      ROL: e.realizadoPor?.rol || '',
      MOTIVO: e.motivoEliminacion || e.motivoRevision || ''
    };
  });
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas), 'Historial');
  XLSX.writeFile(libro, `${nombreArchivo}.xlsx`);
}
