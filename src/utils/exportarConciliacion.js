// Resultado del cruce de un local en una planilla, con las mismas columnas de la hoja GASTOS del presupuesto, más el resultado del cruce
// (ESTADO GASTO y DIFERENCIA). Va una fila por gasto del presupuesto, con su número de fila en el Excel. Los datos (ITEM, ESTATUS,
// ESTE MES, MES…) salen del archivo que se cargó. El navegador no escribe en el Excel del presupuesto: se descarga esto y se pega o se
// busca por FILA.
const ESTADO_WEB = { APROBADO: 'APROBADO', PENDIENTE: 'PENDIENTE EN WEB', RECHAZADO: 'RECHAZADO EN WEB' };

export const COLUMNAS_RESULTADO = ['FILA', 'FECHA', 'ITEM', 'DETALLE', 'MONTO', 'ESTATUS', 'ESTE MES', 'RATIO', 'CUENTA', 'MES', 'MEDIO DE PAGO', 'FOLIO', 'CORRELATIVO', 'ESTADO GASTO', 'DIFERENCIA'];

const unicos = (xs) => [...new Set(xs.map((x) => String(x == null ? '' : x).trim()).filter(Boolean))].join(' / ');
const sinTildes = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Las remuneraciones no llevan boleta en la web: en la planilla quedan con ESTATUS «NO APLICA».
export const esRemuneracion = (ratio) => sinTildes(ratio).includes('remuneracion');

// datos = respuesta de GET /conciliacion/local/:id?planilla=1
export function filasResultado(datos) {
  const resultado = new Map();
  for (const x of datos.relacionados || []) {
    resultado.set(x.fila, {
      estado: ESTADO_WEB[x.estadoWeb] || x.estadoWeb || '', diferencia: x.diferencia,
      folio: unicos((x.lineas || []).map((l) => l.folio)), correlativo: unicos((x.lineas || []).map((l) => l.numeroDocumento))
    });
  }
  for (const x of datos.sinWeb || []) resultado.set(x.fila, { estado: 'NO ESTÁ EN LA WEB', diferencia: x.monto, folio: '', correlativo: '' });
  for (const x of datos.noAplica || []) resultado.set(x.fila, { estado: 'NO APLICA', diferencia: '', folio: '', correlativo: '' });

  // Con las filas del Excel cargado va todo el presupuesto; sin ellas (cruces antiguos) solo las filas que se cruzaron.
  const base = Array.isArray(datos.planilla) && datos.planilla.length > 0
    ? datos.planilla
    : [...resultado.keys()].map((fila) => {
      const x = [...(datos.relacionados || []), ...(datos.sinWeb || []), ...(datos.noAplica || [])].find((y) => y.fila === fila);
      return { fila, fecha: x.fecha, item: '', proveedor: x.detalle, monto: x.monto, ratio: x.ratio, cuenta: x.cuenta };
    });

  return base.map((p) => {
    const r = resultado.get(p.fila) || { estado: '', diferencia: '', folio: '', correlativo: '' };
    return {
      FILA: p.fila, FECHA: p.fecha === '*' ? '' : p.fecha || '', ITEM: p.item || '', DETALLE: p.proveedor || '', MONTO: p.monto,
      ESTATUS: esRemuneracion(p.ratio) ? 'NO APLICA' : p.estatus || '', 'ESTE MES': p.esteMes || '', RATIO: p.ratio || '', CUENTA: p.cuenta || '',
      MES: p.mes || '', 'MEDIO DE PAGO': p.medio || '',
      // lo que el cruce encontró en la web; si no hay, lo que traía el Excel
      FOLIO: r.folio || p.folio || '', CORRELATIVO: r.correlativo || p.correlativo || '', 'ESTADO GASTO': r.estado, DIFERENCIA: r.diferencia
    };
  }).sort((a, b) => a.FILA - b.FILA);
}

export const COLUMNAS_FUERA = ['FECHA', 'ITEM', 'CUENTA CONTABLE', 'MONTO', 'FOLIO', 'CORRELATIVO', 'ESTADO'];
const ESTADO_LINEA = { APROBADO: 'APROBADO', PENDIENTE: 'PENDIENTE', RECHAZADO: 'RECHAZADO' };

// Segunda hoja: lo que está en la web y no en el presupuesto («Solo en la web»).
export function filasFueraDelPresupuesto(datos) {
  return (datos.soloWeb || []).map((l) => ({
    FECHA: String(l.fecha || '').slice(0, 10), ITEM: l.productoNombre || '', 'CUENTA CONTABLE': l.cuentaContable || '', MONTO: l.monto,
    FOLIO: l.folio ? String(l.folio) : '', CORRELATIVO: l.numeroDocumento == null ? '' : l.numeroDocumento, ESTADO: ESTADO_LINEA[l.estado] || l.estado || ''
  })).sort((a, b) => a.FECHA.localeCompare(b.FECHA));
}

export async function descargarResultado(datos, mes) {
  const XLSX = await import('xlsx');
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasResultado(datos), { header: COLUMNAS_RESULTADO }), 'Resultado');
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasFueraDelPresupuesto(datos), { header: COLUMNAS_FUERA }), 'Fuera del presupuesto');
  const nombre = String((datos.local && datos.local.nombre) || 'local').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
  XLSX.writeFile(libro, `Presupuesto vs web ${nombre} ${mes}.xlsx`);
}
