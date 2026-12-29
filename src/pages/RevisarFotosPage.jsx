import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, MenuItem, TextField, Typography } from '@mui/material';
import { listarBoletasFotos, obtenerResumenFotos } from '../services/revisionFotos';
import { describirError } from '../utils/errores';
import { GRUPOS, ORDEN_GRUPOS, TITULO_SIN_LEER, fechaDMA, plata } from '../utils/revisionFotos';
import { COLOR, Cargando } from '../components/dashboard/comunes';
import VisorFotos from '../components/dashboard/VisorFotos';

const SIN_GRUPOS = Object.fromEntries([...ORDEN_GRUPOS, 'sin_leer'].map((g) => [g, 0]));

// «Revisar fotos»: el sistema lee la foto de cada boleta pendiente y la compara con lo ingresado; la persona decide (nada se aprueba ni se
// rechaza solo). Es una ventana aparte: «Por revisar» sigue igual y lo que se decide aquí desaparece de allá, porque es el mismo estado.
export default function RevisarFotosPage() {
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState('');
  const [localId, setLocalId] = useState('');
  const [abriendo, setAbriendo] = useState('');
  const [visor, setVisor] = useState(null);

  const cargar = useCallback(() => {
    setError('');
    return obtenerResumenFotos().then(setResumen).catch((e) => setError(describirError(e)));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const locales = resumen ? resumen.locales : [];
  const elegido = locales.find((l) => l.id === localId);
  const cifras = useMemo(() => {
    if (!resumen) return { pendientes: 0, monto: 0, porGrupo: SIN_GRUPOS };
    return elegido || resumen.total;
  }, [resumen, elegido]);

  async function abrir(grupo) {
    setAbriendo(grupo);
    setError('');
    try {
      const r = await listarBoletasFotos({ locales: localId || undefined, grupo });
      if (r.documentos.length === 0) { setError('No hay boletas en este grupo.'); cargar(); return; }
      setVisor({ grupo, documentos: r.documentos, total: r.total, motivos: r.motivos });
    } catch (e) {
      setError(describirError(e));
    } finally {
      setAbriendo('');
    }
  }

  const cerrarVisor = () => { setVisor(null); cargar(); };

  if (!resumen && !error) return <Cargando />;

  return (
    <Box>
      <Typography variant="h5" fontWeight={700}>Revisar fotos</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        El sistema lee la foto de cada boleta pendiente y la compara con lo ingresado: monto, fecha, folio, tipo de documento y contacto. Tú decides: nada se aprueba ni se rechaza solo.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {resumen && !resumen.lecturaActiva && (
        <Alert severity="info" sx={{ mb: 2 }}>La lectura automática de fotos no está activada en el servidor: las boletas aparecen «sin leer», pero se pueden revisar igual.</Alert>
      )}
      {resumen && (
        <>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
            <TextField select size="small" label="Local" value={localId} onChange={(e) => setLocalId(e.target.value)} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }} sx={{ minWidth: 260, bgcolor: 'background.paper' }}>
              <MenuItem value="">Todos mis locales</MenuItem>
              {locales.map((l) => <MenuItem key={l.id} value={l.id}>{l.nombre} ({l.pendientes})</MenuItem>)}
            </TextField>
            <Typography variant="body2" color="text.secondary">
              {cifras.pendientes} pendientes · {plata(cifras.monto)}
              {cifras.porGrupo.sin_leer ? ` · ${cifras.porGrupo.sin_leer} sin leer todavía` : ''}
              {resumen.ultimaLectura ? ` · última lectura ${fechaDMA(resumen.ultimaLectura)} ${new Date(resumen.ultimaLectura).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}` : ''}
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 1.25, mb: 2 }}>
            {[...ORDEN_GRUPOS, 'sin_leer'].map((g) => {
              const n = cifras.porGrupo[g] || 0;
              const meta = GRUPOS[g] || { color: COLOR.muted, titulo: TITULO_SIN_LEER, detalle: 'todavía no se lee la foto: míralas tú' };
              return (
                <Button key={g} disabled={n === 0 || Boolean(abriendo)} onClick={() => abrir(g)}
                  sx={{ display: 'block', textAlign: 'left', textTransform: 'none', bgcolor: '#fff', color: COLOR.ink, border: `1px solid ${COLOR.linea}`, borderLeft: `4px solid ${meta.color}`, borderRadius: 2, p: 1.5 }}>
                  <Typography variant="body2" fontWeight={600}>{meta.titulo}</Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{n}</Typography>
                  <Typography variant="caption" color="text.secondary">{meta.detalle}</Typography>
                </Button>
              );
            })}
          </Box>
          {abriendo && <LinearProgress sx={{ mb: 2 }} />}

          {locales.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center', color: COLOR.muted }}>No hay boletas pendientes de revisión.</Box>
          ) : (
            <Box sx={{ bgcolor: '#fff', border: `1px solid ${COLOR.linea}`, borderRadius: 2, overflowX: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', '& th, & td': { p: '8px 12px', borderBottom: `1px solid ${COLOR.linea}`, textAlign: 'right', whiteSpace: 'nowrap', fontSize: 13 }, '& th': { color: COLOR.muted, fontWeight: 600 }, '& .izq': { textAlign: 'left' } }}>
                <thead>
                  <tr>
                    <th className="izq">Local</th><th>Pendientes</th><th>Monto</th>
                    {ORDEN_GRUPOS.map((g) => <th key={g}>{GRUPOS[g].titulo}</th>)}<th>{TITULO_SIN_LEER}</th>
                  </tr>
                </thead>
                <tbody>
                  {locales.map((l) => (
                    <Box component="tr" key={l.id} onClick={() => setLocalId(localId === l.id ? '' : l.id)} sx={{ cursor: 'pointer', bgcolor: l.id === localId ? '#E8EDF6' : 'transparent', '&:hover': { bgcolor: '#F1EDE5' } }}>
                      <td className="izq">{l.nombre}</td><td>{l.pendientes}</td><td>{plata(l.monto)}</td>
                      {[...ORDEN_GRUPOS, 'sin_leer'].map((g) => <td key={g}>{l.porGrupo[g] || '–'}</td>)}
                    </Box>
                  ))}
                </tbody>
              </Box>
            </Box>
          )}
          <Box sx={{ mt: 1.5 }}><Chip size="small" variant="outlined" label="Lo que decidas aquí desaparece de «Por revisar»" /></Box>
        </>
      )}

      {visor && (
        <VisorFotos key={visor.grupo} grupo={visor.grupo} documentos={visor.documentos} total={visor.total} motivos={visor.motivos}
          filtroTexto={elegido ? elegido.nombre : ''} onCerrar={cerrarVisor} />
      )}
    </Box>
  );
}
