import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { borrarPresupuesto, obtenerResumen } from '../services/conciliacion';
import { describirError } from '../utils/errores';
import { diaMes, mesPorDefecto, mesesRecientes, nombreMes } from '../utils/conciliacion';
import { Barra, COLOR, Cargando, Kpi, Tarjeta, clp, pct } from '../components/dashboard/comunes';

const fechaCorta = (iso) => (iso ? `${new Date(iso).toLocaleDateString('es-CL')} ${new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}` : '');

export default function ConciliacionPage() {
  const [params, setParams] = useSearchParams();
  const mes = params.get('mes') || mesPorDefecto();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const navegar = useNavigate();
  const [borrando, setBorrando] = useState(false);
  const [decisiones, setDecisiones] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  async function confirmarBorrado() {
    setOcupado(true);
    try {
      const r = await borrarPresupuesto({ mes, incluirDecisiones: decisiones });
      setAviso({ tipo: 'success', texto: `Se borraron los datos del presupuesto de ${r.locales} ${r.locales === 1 ? 'local' : 'locales'} (${nombreMes(mes)}).` });
      setBorrando(false);
      setDecisiones(false);
      setRecarga((n) => n + 1);
    } catch (e) {
      setAviso({ tipo: 'error', texto: describirError(e) });
      setBorrando(false);
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    setDatos(null);
    setError('');
    obtenerResumen(mes)
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((e) => { if (!cancelado) setError(describirError(e)); });
    return () => { cancelado = true; };
  }, [mes, recarga]);

  const meses = [...new Set([mes, ...mesesRecientes(12)])].sort().reverse();
  const t = datos && datos.totales;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={800}>Presupuesto vs web</Typography>
          <Typography variant="body2" color="text.secondary">
            Cada gasto de la hoja GASTOS del presupuesto debe tener su boleta en la web. Elige un local para cargar su presupuesto y relacionar lo que falte. Del Excel solo se guardan las filas de gastos (unos 40 KB por local), no el archivo.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          {t && t.conDatos > 0 && <Button color="error" variant="outlined" onClick={() => setBorrando(true)}>Borrar presupuestos del mes</Button>}
          <TextField select size="small" label="Mes" value={mes} onChange={(e) => setParams({ mes: e.target.value })} sx={{ minWidth: 190 }}>
            {meses.map((m) => <MenuItem key={m} value={m}>{nombreMes(m)}</MenuItem>)}
          </TextField>
        </Box>
      </Box>
      {aviso && <Alert severity={aviso.tipo} sx={{ mb: 2 }} onClose={() => setAviso(null)}>{aviso.texto}</Alert>}
      <Dialog open={borrando} onClose={ocupado ? undefined : () => setBorrando(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Borrar los presupuestos de {nombreMes(mes)}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Se borran los datos del presupuesto que cargaste en tus locales de este mes (gastos leídos del Excel, cruce y alertas). Los gastos de la web y tus archivos Excel no se tocan. Para volver a verlo, carga el presupuesto otra vez.
          </Typography>
          <FormControlLabel control={<Checkbox checked={decisiones} onChange={(e) => setDecisiones(e.target.checked)} />} label="También borrar mis relaciones a mano y los «no aplica» de gastos de este mes" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBorrando(false)} disabled={ocupado}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={confirmarBorrado} disabled={ocupado}>Borrar</Button>
        </DialogActions>
      </Dialog>

      {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => setRecarga((n) => n + 1)}>Reintentar</Button>}>{error}</Alert>}
      {!error && !datos && <Cargando />}

      {datos && (
        <>
          {datos.cierre && datos.cierre.fecha && (
            <Alert severity={datos.cierre.cerrado ? 'warning' : 'info'} sx={{ mb: 2 }}>
              {datos.cierre.cerrado
                ? `El presupuesto de ${nombreMes(mes)} cerró el ${diaMes(datos.cierre.fecha)}: ya no se puede cargar ni relacionar (solo un MASTER).`
                : `El presupuesto de ${nombreMes(mes)} se puede trabajar hasta el ${diaMes(datos.cierre.fecha)} inclusive.`}
            </Alert>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(6, 1fr)' }, gap: 1.5, mb: 2 }}>
            <Tarjeta><Kpi etiqueta="Debe estar en la web" valor={clp(t.requiere)} sub={`${t.requiereN} gastos`} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Aprobado" valor={clp(t.aprobado)} colorValor={COLOR.verde} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Pendiente de revisión" valor={clp(t.pendiente)} colorValor={COLOR.ambar} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Por corregir" valor={clp(t.porCorregir)} sub={`${t.porCorregirN} gastos`} colorValor={COLOR.rojo} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Sin boleta" valor={clp(t.sinBoleta)} sub={`${t.sinBoletaN} gastos`} colorValor={COLOR.rojo} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Solo en la web" valor={clp(t.soloWeb)} sub={`${t.soloWebN} líneas`} /></Tarjeta>
          </Box>

          <Tarjeta titulo="Locales" subtitulo={`${t.conDatos} de ${t.locales} con el presupuesto cargado`}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Local</TableCell>
                  <TableCell align="right">Debe estar</TableCell>
                  <TableCell sx={{ minWidth: 130 }}>Cobertura</TableCell>
                  <TableCell align="right">Aprobado</TableCell>
                  <TableCell align="right">Pendiente</TableCell>
                  <TableCell align="right">Por corregir</TableCell>
                  <TableCell align="right">Sin boleta</TableCell>
                  <TableCell align="right">Solo web</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {datos.locales.map((l) => (
                  <TableRow key={l.localId} hover sx={{ cursor: 'pointer' }} onClick={() => navegar(`/conciliacion/${l.localId}?mes=${mes}`)}>
                    <TableCell>
                      <Typography fontWeight={700} fontSize={14}>{l.nombre}</Typography>
                      {l.sinDatos ? <Chip size="small" label="Sin cargar" sx={{ fontSize: 11 }} /> : <Typography variant="caption" color="text.secondary">Cargado {fechaCorta(l.actualizadoEn)}</Typography>}
                    </TableCell>
                    {l.sinDatos ? <TableCell colSpan={7} sx={{ color: COLOR.muted }}>Entra para cargar el presupuesto de este local.</TableCell> : (
                      <>
                        <TableCell align="right">{clp(l.resumen.requiere)}</TableCell>
                        <TableCell>
                          <Barra valor={(l.resumen.cobertura || 0) * 100} color={l.resumen.cobertura >= 1 ? COLOR.verde : COLOR.ambar} />
                          <Typography variant="caption" color="text.secondary">{l.resumen.cobertura == null ? '—' : pct((l.resumen.cobertura || 0) * 100, 0)}</Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ color: COLOR.verde }}>{clp(l.resumen.aprobado)}</TableCell>
                        <TableCell align="right" sx={{ color: COLOR.ambar }}>{clp(l.resumen.pendiente)}</TableCell>
                        <TableCell align="right" sx={{ color: l.resumen.porCorregirN ? COLOR.rojo : undefined }}>{clp(l.resumen.porCorregir)}</TableCell>
                        <TableCell align="right" sx={{ color: l.resumen.sinBoletaN ? COLOR.rojo : undefined, fontWeight: l.resumen.sinBoletaN ? 700 : 400 }}>
                          {clp(l.resumen.sinBoleta)} <Typography component="span" variant="caption">({l.resumen.sinBoletaN})</Typography>
                        </TableCell>
                        <TableCell align="right">{l.resumen.soloWebN}</TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Tarjeta>
        </>
      )}
    </Box>
  );
}
