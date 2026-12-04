// Etiquetas y colores del cruce con el presupuesto.
export const ETIQUETA_RESULTADO = { CALZA: 'Calza con el presupuesto', DIFERENCIA: 'Con diferencia', NO_ESTA: 'No está en el presupuesto', SIN_CRUZAR: 'Sin cruzar' };
export const COLOR_RESULTADO = {
  CALZA: { color: '#3B7A57', bg: '#E1EFE6' },
  DIFERENCIA: { color: '#B3541E', bg: '#FBE7D8' },
  NO_ESTA: { color: '#B3541E', bg: '#FBE7D8' },
  SIN_CRUZAR: { color: '#6B6558', bg: '#F1EDE5' }
};
export const ETIQUETA_TIPO_CRUCE = { boleta: 'Mismo monto y fecha', suma: 'Suma de líneas', aprox: 'Monto parecido', manual: 'A mano', correlativo: 'Por correlativo' };

// Filtro de la cola de Revisión (?conciliacion=).
export const FILTROS_CONCILIACION = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'DIFERENCIA,NO_ESTA', etiqueta: 'Con diferencia o fuera del presupuesto' },
  { valor: 'CALZA', etiqueta: 'Calzan con el presupuesto' },
  { valor: 'SIN_CRUZAR', etiqueta: 'Sin cruzar' }
];

// Mes en curso "AAAA-MM" y vecinos, para el selector de mes.
export function mesActual(ahora = new Date()) {
  return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`;
}
export function mesesRecientes(cantidad = 12, ahora = new Date()) {
  const salida = [];
  for (let i = 0; i < cantidad; i += 1) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    salida.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return salida;
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (mes) => { const [a, m] = mes.split('-').map(Number); return `${MESES[m - 1]} ${a}`; };
export const diaMes = (iso) => { if (!iso) return '—'; const [, m, d] = iso.split('-').map(Number); return `${d}/${String(m).padStart(2, '0')}`; };
