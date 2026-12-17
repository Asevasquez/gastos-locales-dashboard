// Resultado del cruce de un local en una planilla, por si se quiere dejar en el Excel del presupuesto (columnas FILA a DIFERENCIA, con RATIO entre CUENTA y MONTO; las últimas, M a P de GASTOS:
// FOLIO, CORRELATIVO, ESTADO GASTO y DIFERENCIA). Va una fila por gasto del presupuesto, con su número de fila en el Excel.
// El navegador no escribe en el Excel del presupuesto: se descarga esto y se pega o se busca por FILA.
const ESTADO_WEB = { APROBADO: 'APROBADO', PENDIENTE: 'PENDIENTE EN WEB', RECHAZADO: 'RECHAZADO EN WEB' };

const unicos = (xs) => [...new Set(xs.map((x) => String(x == null ? '' : x).trim()).filter(Boolean))].join(' / ');

// datos = respuesta de GET /conciliacion/local/:id
export function filasResultado(datos) {
  const filas = [
    ...datos.relacionados.map((x) => ({
      FILA: x.fila, FECHA: x.fecha, DETALLE: x.detalle, CUENTA: x.cuenta, RATIO: x.ratio || '', MONTO: x.monto,
      FOLIO: unicos(x.lineas.map((l) => l.folio)), CORRELATIVO: unicos(x.lineas.map((l) => l.numeroDocumento)),
      'ESTADO GASTO': ESTADO_WEB[x.estadoWeb] || x.estadoWeb || '', DIFERENCIA: x.diferencia
    })),
    ...datos.sinWeb.map((x) => ({ FILA: x.fila, FECHA: x.fecha, DETALLE: x.detalle, CUENTA: x.cuenta, RATIO: x.ratio || '', MONTO: x.monto, FOLIO: '', CORRELATIVO: '', 'ESTADO GASTO': 'NO ESTÁ EN LA WEB', DIFERENCIA: x.monto })),
    ...datos.noAplica.map((x) => ({ FILA: x.fila, FECHA: x.fecha, DETALLE: x.detalle, CUENTA: x.cuenta, RATIO: x.ratio || '', MONTO: x.monto, FOLIO: '', CORRELATIVO: '', 'ESTADO GASTO': 'NO APLICA', DIFERENCIA: '' }))
  ];
  return filas.sort((a, b) => a.FILA - b.FILA);
}

export async function descargarResultado(datos, mes) {
  const XLSX = await import('xlsx');
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasResultado(datos)), 'Resultado');
  const nombre = String((datos.local && datos.local.nombre) || 'local').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
  XLSX.writeFile(libro, `Presupuesto vs web ${nombre} ${mes}.xlsx`);
}
