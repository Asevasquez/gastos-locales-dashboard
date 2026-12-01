// Reglas (puras) del ingreso de una boleta o factura con uno o más productos desde la web. Son las mismas que usa
// la app del teléfono; el servidor vuelve a validar todo.
import { MAX_FOTOS } from './fotos';

export const MAX_PRODUCTOS = 30;
export const FOLIO_MAX = 30;
export const ITEM_MIN = 2; // el ítem se escribe: qué se compró o a qué corresponde
export const ITEM_MAX = 120;

// Ayudas del plan contable ([{ categoria, cuentas }])
export const categoriasDe = (plan) => plan.map((c) => c.categoria);
export const cuentasDe = (plan, categoria) => (plan.find((c) => c.categoria === categoria) || { cuentas: [] }).cuentas;

export const UNIDADES = ['UN', 'KG', 'LT', 'GR'];

// Clave única de la boleta: si el envío se repite (doble clic, reintento) el servidor devuelve lo ya guardado en
// vez de crear otra.
export function claveNueva() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// Devuelve el mensaje de error, o null si el folio sirve.
export function validarFolio(texto) {
  const folio = String(texto == null ? '' : texto).trim().replace(/\s+/g, ' ');
  if (!folio) return 'Ingresa el número de documento o folio de la boleta';
  if (folio.length > FOLIO_MAX) return `El folio no puede tener más de ${FOLIO_MAX} caracteres`;
  const soloAlfanumerico = folio.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!soloAlfanumerico || /^0+$/.test(soloAlfanumerico)) {
    return 'El folio no es válido: escribe el número que aparece en el documento';
  }
  return null;
}

// ¿El formulario del producto actual está sin tocar? (el motivo no cuenta: se precarga con el del producto anterior)
export function editorVacio({ categoria, cuentaContable, item, cantidad, monto }) {
  return (
    !categoria &&
    !cuentaContable &&
    !String(item || '').trim() &&
    !String(cantidad || '').trim() &&
    !String(monto || '').trim()
  );
}

// Categoría y cuenta se eligen de la lista (el servidor vuelve a comprobar que la cuenta sea de esa categoría); el ítem se escribe.
export function validarLinea({ categoria, cuentaContable, item, cantidad, monto, motivo }) {
  if (!categoria) return 'Selecciona la categoría';
  if (!cuentaContable) return 'Selecciona la cuenta contable';
  const texto = String(item || '').trim();
  if (texto.length < ITEM_MIN) return 'Escribe el ítem: qué se compró o a qué corresponde';
  if (texto.length > ITEM_MAX) return `El ítem es demasiado largo (máximo ${ITEM_MAX} caracteres)`;
  if (!cantidad || parseFloat(cantidad) <= 0) return 'Ingresa una cantidad válida';
  if (!monto || parseFloat(monto) <= 0) return 'Ingresa un monto válido';
  if (!String(motivo || '').trim()) return 'Ingresa el motivo del gasto';
  return null;
}

let contador = 0;
export function crearLinea({ categoria, cuentaContable, item, cantidad, unidad, monto, motivo }) {
  contador += 1;
  return {
    id: `l${Date.now().toString(36)}${contador}`,
    productoNombre: String(item).trim().replace(/\s+/g, ' '),
    categoria,
    cuentaContable,
    cantidad: parseFloat(cantidad),
    unidad,
    monto: parseFloat(monto),
    motivo: String(motivo).trim()
  };
}

export function totalDocumento(lineas) {
  return lineas.reduce((acc, l) => acc + l.monto, 0);
}

export function textoProductos(n) {
  return `${n} ${n === 1 ? 'producto' : 'productos'}`;
}

// Validación de todo el documento (con las líneas ya reunidas). Devuelve el mensaje de error, o null.
export function validarDocumento({ local, fecha, folio, medioPago, fotos, lineas, hoy }) {
  if (!local) return 'Selecciona el local';
  if (!fecha) return 'Ingresa la fecha del gasto';
  if (hoy && fecha > hoy) return 'La fecha del gasto no puede ser futura';
  const errorFolio = validarFolio(folio);
  if (errorFolio) return errorFolio;
  if (!medioPago) return 'Selecciona el medio de pago';
  if (!fotos || fotos.length === 0) return 'Adjunta al menos una foto de la boleta o factura';
  if (fotos.length > MAX_FOTOS) return `Una boleta puede tener hasta ${MAX_FOTOS} fotos`;
  if (lineas.length === 0) return 'Agrega al menos un producto';
  if (lineas.length > MAX_PRODUCTOS) return `Una boleta puede tener hasta ${MAX_PRODUCTOS} productos`;
  return null;
}

// Cuerpo que se envía al servidor (sin la foto: la agrega el servicio una vez subida).
export function armarPayloadDocumento({ claveDocumento, local, folio, fecha, medioPago, lineas, confirmarFolioRepetido }) {
  return {
    claveDocumento,
    local: local._id || local,
    folio: String(folio).trim(),
    fecha,
    medioPago,
    items: lineas.map((l) => ({
      categoria: l.categoria,
      cuentaContable: l.cuentaContable,
      item: l.productoNombre,
      cantidad: l.cantidad,
      unidadMedida: l.unidad,
      monto: l.monto,
      motivo: l.motivo
    })),
    ...(confirmarFolioRepetido ? { confirmarFolioRepetido: true } : {})
  };
}

// Cuerpo de la corrección de una boleta rechazada (sin las fotos: las agrega el servicio). Cada producto que ya existía
// lleva su `gastoId`; los demás son nuevos, y los que ya no estén se quitan. `claveEdicion` identifica este intento: si
// se repite (reintento), el servidor no duplica nada.
export function armarPayloadCorreccion({ claveEdicion, folio, fecha, medioPago, lineas, confirmarFolioRepetido }) {
  return {
    claveEdicion,
    folio: String(folio).trim(),
    fecha,
    medioPago,
    items: lineas.map((l) => ({
      ...(l.gastoId ? { gastoId: l.gastoId } : {}),
      categoria: l.categoria,
      cuentaContable: l.cuentaContable,
      item: l.productoNombre,
      cantidad: l.cantidad,
      unidadMedida: l.unidad,
      monto: l.monto,
      motivo: l.motivo
    })),
    ...(confirmarFolioRepetido ? { confirmarFolioRepetido: true } : {})
  };
}

// Lo que se le pregunta antes de guardar: un gasto, o una boleta con varios productos, por el monto total.
//   totalTexto: el monto ya con formato ($5.543). Al corregir se indica que quedará pendiente de revisión.
export function mensajeConfirmacion({ productos, totalTexto, correccion = false, numero = null }) {
  if (correccion) {
    return `Se enviará la corrección de la boleta${numero ? ` N° ${numero}` : ''} con ${textoProductos(productos)} por el monto ${totalTexto}. Quedará pendiente de revisión.`;
  }
  return productos === 1
    ? `Se agregará un gasto por el monto ${totalTexto}.`
    : `Se agregará una boleta con ${productos} productos por el monto ${totalTexto}.`;
}
