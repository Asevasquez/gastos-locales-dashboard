// Textos y ayudas de «Revisar fotos».
export const GRUPOS = {
  lista: { color: '#3B7A57', titulo: 'Listas para aprobar', detalle: 'boleta con monto, folio y fecha iguales' },
  problema: { color: '#F20000', titulo: 'Con problema', detalle: 'algo de la foto no cuadra con lo ingresado' },
  mano: { color: '#C98A2B', titulo: 'Escritas a mano', detalle: 'vales y formularios: revisa tú si traen contacto' },
  ver: { color: '#C98A2B', titulo: 'Por mirar', detalle: 'no se pudo confirmar todo' }
};
export const ORDEN_GRUPOS = ['lista', 'problema', 'mano', 'ver'];
export const TITULO_SIN_LEER = 'Sin leer';

export const TIPOS = {
  boleta: 'Boleta',
  varios: 'Varios documentos en la foto',
  mano: 'Vale o formulario a mano',
  app: 'Viaje de app',
  ticket: 'Ticket: no parece boleta',
  sin_doc: 'No se ve un documento'
};

const formato = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
export const plata = (v) => (v == null ? '–' : `$${formato.format(v)}`);
export const fechaDMA = (f) => (f ? String(f).slice(0, 10).split('-').reverse().join('-') : '–');
export const POR_PAGINA_GALERIA = 24;

// Índice de la siguiente boleta sin decidir después de `desde` (o la primera sin decidir); -1 si no queda ninguna.
export function siguienteSinDecidir(lista, desde) {
  const despues = lista.findIndex((x, k) => k > desde && !x.decision);
  return despues >= 0 ? despues : lista.findIndex((x) => !x.decision);
}
