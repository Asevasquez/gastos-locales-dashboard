import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Menu, MenuItem, Tab, Tabs,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { borrarPresupuesto, cargarPresupuesto, marcarNoAplica, obtenerLocal, obtenerLocalConPlanilla, quitarRelacion, relacionar, relacionarVarios } from '../services/conciliacion';
import { leerPresupuestoDeArchivo } from '../utils/presupuestoExcel';
import { descargarResultado } from '../utils/exportarConciliacion';
import { describirError } from '../utils/errores';
import { COLOR_RESULTADO, ETIQUETA_TIPO_CRUCE, diaMes, mesDelArchivo, mesPorDefecto, mesesRecientes, nombreMes } from '../utils/conciliacion';
import { COLOR, ChipEstado, Cargando, Kpi, Tarjeta, clp } from '../components/dashboard/comunes';

const linea = (l) => `${l.numeroDocumento != null ? `N° ${l.numeroDocumento}` : 'Sin N°'} · ${l.productoNombre || ''}`;

// Una línea de la web: N° de documento, producto, monto y estado.
function LineaWeb({ l }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
      <span>{linea(l)}</span>
      <strong>{clp(l.monto)}</strong>
      <ChipEstado estado={l.estado} />
      {l.fotos && l.fotos[0] && <a href={l.fotos[0]} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>boleta</a>}
    </Box>
  );
}

function ChipDif({ dif }) {
  if (dif == null) return null;
  const calza = Math.abs(dif) <= 1;
  const c = COLOR_RESULTADO[calza ? 'CALZA' : 'DIFERENCIA'];
  return <Chip size="small" label={calza ? 'Calza' : `Dif. ${clp(dif)}`} sx={{ bgcolor: c.bg, color: c.color, fontWeight: 700, fontSize: 11 }} />;
}

// Relacionar a mano: se marcan uno o varios gastos del presupuesto y una o varias líneas de la web (varias filas = una sola boleta).
function DialogRelacionar({ abierto, datos, filasIniciales, idsIniciales, onCerrar, onConfirmar, ocupado, error }) {
  const [filas, setFilas] = useState(new Set());
  const [ids, setIds] = useState(new Set());
  useEffect(() => { if (abierto) { setFilas(new Set(filasIniciales)); setIds(new Set(idsIniciales)); } }, [abierto, filasIniciales, idsIniciales]);
  const alternar = (set, setSet, v) => setSet((p) => { const n = new Set(p); if (n.has(v)) n.delete(v); else n.add(v); return n; });
  const gastos = datos.sinWeb.filter((x) => filas.has(x.fila));
  const lineas = datos.soloWeb.filter((x) => ids.has(x.gastoId));
  const totalPpto = gastos.reduce((a, x) => a + x.monto, 0);
  const totalWeb = lineas.reduce((a, x) => a + x.monto, 0);
  const dif = Math.round(totalPpto - totalWeb);
  return (
    <Dialog open={abierto} onClose={ocupado ? undefined : onCerrar} maxWidth="md" fullWidth>
      <DialogTitle>Relacionar gasto del presupuesto con la web</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Marca el gasto del presupuesto y la boleta (o boletas) de la web que le corresponden. Si dos gastos del presupuesto se subieron en una sola boleta, marca los dos.
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          <Box>
            <Typography fontWeight={700} fontSize={13} sx={{ mb: 0.5 }}>Presupuesto (sin boleta)</Typography>
            <Box sx={{ maxHeight: 300, overflowY: 'auto', border: `1px solid ${COLOR.linea}`, borderRadius: 1 }}>
              {datos.sinWeb.length === 0 && <Typography sx={{ p: 2, color: COLOR.muted, fontSize: 13 }}>No quedan gastos sin boleta.</Typography>}
              {datos.sinWeb.map((x) => (
                <Box key={x.fila} sx={{ display: 'flex', gap: 1, alignItems: 'center', px: 1, py: 0.5, borderBottom: `1px solid ${COLOR.pista}` }}>
                  <Checkbox size="small" checked={filas.has(x.fila)} onChange={() => alternar(filas, setFilas, x.fila)} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontSize={13} noWrap>{diaMes(x.fecha)} · {x.detalle || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{x.cuenta} · fila {x.fila}</Typography>
                  </Box>
                  <strong style={{ fontSize: 13 }}>{clp(x.monto)}</strong>
                </Box>
              ))}
            </Box>
          </Box>
          <Box>
            <Typography fontWeight={700} fontSize={13} sx={{ mb: 0.5 }}>Web (sin gasto en el presupuesto)</Typography>
            <Box sx={{ maxHeight: 300, overflowY: 'auto', border: `1px solid ${COLOR.linea}`, borderRadius: 1 }}>
              {datos.soloWeb.length === 0 && <Typography sx={{ p: 2, color: COLOR.muted, fontSize: 13 }}>No quedan líneas de la web sin relacionar.</Typography>}
              {datos.soloWeb.map((x) => (
                <Box key={x.gastoId} sx={{ display: 'flex', gap: 1, alignItems: 'center', px: 1, py: 0.5, borderBottom: `1px solid ${COLOR.pista}` }}>
                  <Checkbox size="small" checked={ids.has(x.gastoId)} onChange={() => alternar(ids, setIds, x.gastoId)} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontSize={13} noWrap>{diaMes(String(x.fecha).slice(0, 10))} · {x.productoNombre}</Typography>
                    <Typography variant="caption" color="text.secondary">{x.numeroDocumento != null ? `N° ${x.numeroDocumento}` : 'Sin N°'} · {x.cuentaContable}</Typography>
                  </Box>
                  <strong style={{ fontSize: 13 }}>{clp(x.monto)}</strong>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <Box sx={{ mt: 2, p: 1.5, borderRadius: 1, bgcolor: 'background.default', display: 'flex', gap: 3, flexWrap: 'wrap', alignItems: 'center' }}>
          <span>Presupuesto: <strong>{clp(totalPpto)}</strong></span>
          <span>Web: <strong>{clp(totalWeb)}</strong></span>
          {gastos.length > 0 && lineas.length > 0 && <ChipDif dif={dif} />}
        </Box>
        {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
        <Button variant="contained" disabled={ocupado || gastos.length === 0 || lineas.length === 0} onClick={() => onConfirmar({ filas: [...filas], gastoIds: [...ids] })}>
          Relacionar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Confirmar({ pedido, onCancelar, onConfirmar, ocupado }) {
  return (
    <Dialog open={!!pedido} onClose={ocupado ? undefined : onCancelar} maxWidth="xs" fullWidth>
      <DialogTitle>{pedido && pedido.titulo}</DialogTitle>
      <DialogContent><Typography variant="body2">{pedido && pedido.texto}</Typography></DialogContent>
      <DialogActions>
        <Button onClick={onCancelar} disabled={ocupado}>Cancelar</Button>
        <Button variant="contained" onClick={onConfirmar} disabled={ocupado}>{(pedido && pedido.boton) || 'Confirmar'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ConciliacionLocalPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const mes = params.get('mes') || mesPorDefecto();
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const entrada = useRef(null);

  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [pestana, setPestana] = useState('sin');
  const [dialogo, setDialogo] = useState(null); // { filas, ids }
  const [errorDialogo, setErrorDialogo] = useState('');
  const [confirmar, setConfirmar] = useState(null);
  const [menu, setMenu] = useState(null); // { ancla, fila }
  const [recarga, setRecarga] = useState(0);
  const [elegidas, setElegidas] = useState(new Set());
  const [borrando, setBorrando] = useState(false);
  const [decisiones, setDecisiones] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setError('');
    obtenerLocal(id, mes)
      .then((d) => { if (!cancelado) { setDatos(d); setElegidas(new Set()); } })
      .catch((e) => { if (!cancelado) setError(describirError(e)); });
    return () => { cancelado = true; };
  }, [id, mes, recarga]);

  const refrescar = useCallback(() => setRecarga((n) => n + 1), []);
  const esMaster = usuario && usuario.rol === 'MASTER';
  const cerrado = !!(datos && datos.cierre && datos.cierre.cerrado);
  const puedeEditar = !!usuario && ['ANALISTA', 'MASTER'].includes(usuario.rol) && (!cerrado || esMaster);
  const meses = [...new Set([mes, ...mesesRecientes(12)])].sort().reverse();

  // Ejecuta una acción del servidor y deja el aviso con el resultado.
  async function ejecutar(accion, textoOk) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await accion();
      if (textoOk) setAviso({ tipo: 'success', texto: typeof textoOk === 'function' ? textoOk(r) : textoOk });
      refrescar();
      return true;
    } catch (e) {
      return describirError(e);
    } finally {
      setOcupado(false);
    }
  }

  async function elegirArchivo(e) {
    const archivo = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    setAviso(null);
    setOcupado(true);
    try {
      const filas = await leerPresupuestoDeArchivo(archivo);
      if (filas.length === 0) throw new Error('No se encontró ningún gasto en la hoja GASTOS.');
      // Las fechas del archivo mandan: si es de otro mes que el elegido, se carga en el mes del archivo.
      const mesArchivo = mesDelArchivo(filas) || mes;
      const r = await cargarPresupuesto({ mes: mesArchivo, localId: id, filas, forzar: mesArchivo !== mes ? false : cerrado && esMaster });
      const cambio = mesArchivo !== mes ? ` Era de ${nombreMes(mesArchivo)}, por eso se cambió el mes.` : '';
      const sinGastos = r.resumen.requiereN === 0 ? ' No se encontró ningún gasto que deba estar en la web: revisa que sea el archivo del local correcto.' : '';
      setAviso({ tipo: r.resumen.requiereN === 0 ? 'warning' : 'success', texto: `Presupuesto cargado (${archivo.name}): ${r.resumen.requiereN} gastos deben estar en la web, ${r.resumen.sinBoletaN} sin boleta.${cambio}${sinGastos}` });
      if (mesArchivo !== mes) setParams({ mes: mesArchivo }); else refrescar();
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.response ? describirError(err) : err.message || 'No se pudo leer el archivo.' });
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarRelacion({ filas, gastoIds }) {
    setErrorDialogo('');
    const r = await ejecutar(() => relacionar({ mes, localId: id, filas, gastoIds }), 'Relacionado.');
    if (r === true) setDialogo(null); else setErrorDialogo(r);
  }

  async function accionSimple(accion, textoOk) {
    const r = await ejecutar(accion, textoOk);
    if (r !== true) setAviso({ tipo: 'error', texto: r });
  }

  const aceptarSugerencias = () => {
    const pares = datos.sinWeb.filter((x) => x.sugerencias.length === 1).map((x) => ({ fila: x.fila, gastoIds: [x.sugerencias[0].gastoId] }));
    const vistos = new Set();
    const unicos = pares.filter((p) => { if (vistos.has(p.gastoIds[0])) return false; vistos.add(p.gastoIds[0]); return true; });
    setConfirmar({
      titulo: 'Aceptar sugerencias',
      texto: `Se relacionarán ${unicos.length} gastos con la línea de la web que tienen como única sugerencia. Revisa después las diferencias de monto.`,
      boton: 'Aceptar',
      accion: () => accionSimple(() => relacionarVarios({ mes, localId: id, pares: unicos }), (r) => `${r.hechos} relaciones hechas${r.noSePudo && r.noSePudo.length ? `; ${r.noSePudo.length} no se pudieron` : ''}.`)
    });
  };

  // La planilla lleva todas las filas del Excel cargado: se piden al servidor al descargar (no viajan en cada pantalla).
  async function descargar() {
    try {
      await descargarResultado(await obtenerLocalConPlanilla(id, mes), mes);
    } catch (e) {
      setAviso({ tipo: 'error', texto: describirError(e) });
    }
  }

  async function confirmarBorrado() {
    setBorrando(false);
    const r = await ejecutar(() => borrarPresupuesto({ mes, localId: id, incluirDecisiones: decisiones }), 'Se borraron los datos del presupuesto de este local. Para volver a verlo, cárgalo otra vez.');
    if (r !== true) setAviso({ tipo: 'error', texto: r });
    setDecisiones(false);
  }

  const sugerenciasUnicas = useMemo(() => (datos && datos.sinWeb ? datos.sinWeb.filter((x) => x.sugerencias.length === 1).length : 0), [datos]);

  if (error) return <Alert severity="error" action={<Button color="inherit" size="small" onClick={refrescar}>Reintentar</Button>}>{error}</Alert>;
  if (!datos) return <Cargando />;
  const r = datos.resumen;

  const abrirRelacionar = (filas = [], ids = []) => { setErrorDialogo(''); setDialogo({ filas, ids }); };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <IconButton onClick={() => navegar(`/conciliacion?mes=${mes}`)} aria-label="Volver"><ArrowBackIcon /></IconButton>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h5" fontWeight={800}>{datos.local.nombre}</Typography>
          <Typography variant="body2" color="text.secondary">Presupuesto vs web · {nombreMes(mes)}</Typography>
        </Box>
        <TextField select size="small" label="Mes" value={mes} onChange={(e) => setParams({ mes: e.target.value })} sx={{ minWidth: 170 }}>
          {meses.map((m) => <MenuItem key={m} value={m}>{nombreMes(m)}</MenuItem>)}
        </TextField>
        {!datos.sinDatos && (
          <Tooltip title="Una planilla con todos los gastos del presupuesto y su resultado (folio, correlativo, estado y diferencia), para dejarlos en el Excel">
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={descargar}>Descargar resultado</Button>
          </Tooltip>
        )}
        {puedeEditar && !datos.sinDatos && (
          <Tooltip title="Borra del servidor las filas del presupuesto cargado y el cruce de este local y mes">
            <Button color="error" variant="outlined" startIcon={<DeleteOutlineIcon />} disabled={ocupado} onClick={() => setBorrando(true)}>Borrar presupuesto</Button>
          </Tooltip>
        )}
        {puedeEditar && (
          <>
            <input ref={entrada} type="file" accept=".xlsx,.xlsm" hidden onChange={elegirArchivo} data-testid="archivo-presupuesto" />
            <Button variant="contained" startIcon={<UploadFileIcon />} disabled={ocupado} onClick={() => entrada.current && entrada.current.click()}>
              {datos.sinDatos ? 'Cargar presupuesto' : 'Volver a cargar'}
            </Button>
          </>
        )}
      </Box>

      {datos.cierre && datos.cierre.fecha && (
        <Alert severity={cerrado ? 'warning' : 'info'} sx={{ mb: 2 }}>
          {cerrado ? `El mes cerró el ${diaMes(datos.cierre.fecha)}${esMaster ? ': como MASTER todavía puedes cambiarlo.' : ': ya no se puede cambiar.'}` : `Se puede trabajar hasta el ${diaMes(datos.cierre.fecha)} inclusive.`}
        </Alert>
      )}
      {aviso && <Alert severity={aviso.tipo} sx={{ mb: 2 }} onClose={() => setAviso(null)}>{aviso.texto}</Alert>}

      {datos.sinDatos && (
        <Alert severity="info">
          Aún no se ha cargado el presupuesto de este local para {nombreMes(mes)}. {puedeEditar ? 'Pulsa «Cargar presupuesto» y elige el archivo Excel del local (desde tu carpeta de Dropbox): se lee la hoja GASTOS en tu computador y solo se envían las filas de gastos.' : ''}
        </Alert>
      )}
      {!datos.sinDatos && !datos.tienePresupuesto && puedeEditar && (
        <Alert severity="warning" sx={{ mb: 2 }}>Este cruce lo envió el panel antiguo: para relacionar a mano, vuelve a cargar el presupuesto aquí.</Alert>
      )}

      {!datos.sinDatos && r && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(5, 1fr)' }, gap: 1.5, mb: 2 }}>
            <Tarjeta><Kpi etiqueta="Debe estar en la web" valor={clp(r.requiere)} sub={`${r.requiereN} gastos`} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Aprobado" valor={clp(r.aprobado)} colorValor={COLOR.verde} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Pendiente" valor={clp(r.pendiente)} colorValor={COLOR.ambar} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Por corregir" valor={clp(r.porCorregir)} colorValor={COLOR.rojo} /></Tarjeta>
            <Tarjeta><Kpi etiqueta="Sin boleta" valor={clp(r.sinBoleta)} sub={`${r.sinBoletaN} gastos`} colorValor={COLOR.rojo} /></Tarjeta>
          </Box>

          {(datos.alertas.sospechosos.length > 0 || datos.alertas.repetidosWeb.length > 0 || datos.alertas.repetidosPpto.length > 0) && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <strong>Revisa estas alertas</strong>
              {datos.alertas.sospechosos.length > 0 && (
                <Box sx={{ fontSize: 13, mt: 0.5 }}>
                  {datos.alertas.sospechosos.length} línea(s) de la web con monto menor a $100, probablemente cargadas en miles:{' '}
                  {datos.alertas.sospechosos.map((l) => `${l.productoNombre} (${clp(l.monto)})`).join(', ')}
                </Box>
              )}
              {datos.alertas.repetidosWeb.map((ls) => (
                <Box key={ls.map((l) => l.gastoId).join('-')} sx={{ fontSize: 13, mt: 0.5 }}>
                  Posible boleta repetida en la web: {ls.map((l) => `${l.numeroDocumento != null ? `N° ${l.numeroDocumento}` : 'sin N°'} · ${l.productoNombre} · ${clp(l.monto)}`).join('  y  ')}
                </Box>
              ))}
              {datos.alertas.repetidosPpto.map((fs) => (
                <Box key={fs.map((f) => f.fila).join('-')} sx={{ fontSize: 13, mt: 0.5 }}>
                  Posible gasto repetido en el presupuesto: filas {fs.map((f) => f.fila).join(' y ')} · {fs[0].detalle} · {clp(fs[0].monto)} · {diaMes(fs[0].fecha)}
                </Box>
              ))}
            </Alert>
          )}

          {datos.huerfanas.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {datos.huerfanas.length} relación(es) hechas a mano ya no se pueden aplicar:
              {datos.huerfanas.map((h) => <Box key={`${h.fila}-${h.monto}`} sx={{ fontSize: 13 }}>Fila {h.fila} · {h.detalle} · {clp(h.monto)} — {h.motivo}</Box>)}
            </Alert>
          )}

          <Tarjeta>
            <Tabs value={pestana} onChange={(_, v) => setPestana(v)} sx={{ mb: 2 }} variant="scrollable">
              <Tab value="sin" label={`Sin boleta (${datos.sinWeb.length})`} />
              <Tab value="web" label={`Solo en la web (${datos.soloWeb.length})`} />
              <Tab value="rel" label={`Relacionados (${datos.relacionados.length})`} />
              <Tab value="na" label={`No aplica (${datos.noAplica.length})`} />
            </Tabs>

            {pestana === 'sin' && (
              <>
                <Box sx={{ display: 'flex', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
                  {puedeEditar && <Button size="small" variant="outlined" disabled={elegidas.size === 0 || ocupado} onClick={() => abrirRelacionar([...elegidas])}>Relacionar los marcados ({elegidas.size})</Button>}
                  {puedeEditar && <Button size="small" variant="outlined" disabled={sugerenciasUnicas === 0 || ocupado} onClick={aceptarSugerencias}>Aceptar sugerencias ({sugerenciasUnicas})</Button>}
                </Box>
                {datos.sinWeb.length === 0 ? <Typography sx={{ color: COLOR.muted, py: 3, textAlign: 'center' }}>No hay gastos del presupuesto sin boleta.</Typography> : (
                  <Table size="small">
                    <TableHead><TableRow>{puedeEditar && <TableCell padding="checkbox" />}<TableCell>Fecha</TableCell><TableCell>Detalle</TableCell><TableCell>Cuenta</TableCell><TableCell align="right">Monto</TableCell><TableCell>Sugerencias de la web</TableCell>{puedeEditar && <TableCell />}</TableRow></TableHead>
                    <TableBody>
                      {datos.sinWeb.map((x) => (
                        <TableRow key={x.fila}>
                          {puedeEditar && <TableCell padding="checkbox"><Checkbox size="small" checked={elegidas.has(x.fila)} onChange={() => setElegidas((p) => { const n = new Set(p); if (n.has(x.fila)) n.delete(x.fila); else n.add(x.fila); return n; })} /></TableCell>}
                          <TableCell>{diaMes(x.fecha)}</TableCell>
                          <TableCell>{x.detalle || '—'}<Typography variant="caption" display="block" color="text.secondary">fila {x.fila}</Typography></TableCell>
                          <TableCell>{x.cuenta}</TableCell>
                          <TableCell align="right"><strong>{clp(x.monto)}</strong></TableCell>
                          <TableCell>
                            {x.sugerencias.map((s) => (
                              <Box key={s.gastoId} sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                                <LineaWeb l={s} />
                                <ChipDif dif={s.diferencia} />
                                {puedeEditar && <Button size="small" disabled={ocupado} onClick={() => accionSimple(() => relacionar({ mes, localId: id, filas: [x.fila], gastoIds: [s.gastoId] }), 'Relacionado.')}>Relacionar</Button>}
                              </Box>
                            ))}
                          </TableCell>
                          {puedeEditar && (
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              <Button size="small" onClick={() => abrirRelacionar([x.fila])}>Elegir…</Button>
                              <Button size="small" color="inherit" onClick={(e) => setMenu({ ancla: e.currentTarget, fila: x })}>No aplica</Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </>
            )}

            {pestana === 'web' && (
              datos.soloWeb.length === 0 ? <Typography sx={{ color: COLOR.muted, py: 3, textAlign: 'center' }}>Todas las líneas de la web están en el presupuesto.</Typography> : (
                <Table size="small">
                  <TableHead><TableRow><TableCell>Fecha</TableCell><TableCell>N°</TableCell><TableCell>Producto</TableCell><TableCell>Cuenta</TableCell><TableCell align="right">Monto</TableCell><TableCell>Estado</TableCell>{puedeEditar && <TableCell />}</TableRow></TableHead>
                  <TableBody>
                    {datos.soloWeb.map((x) => (
                      <TableRow key={x.gastoId}>
                        <TableCell>{diaMes(String(x.fecha).slice(0, 10))}</TableCell>
                        <TableCell>{x.numeroDocumento != null ? x.numeroDocumento : '—'}</TableCell>
                        <TableCell>{x.productoNombre}{x.fotos && x.fotos[0] && <> · <a href={x.fotos[0]} target="_blank" rel="noreferrer">boleta</a></>}</TableCell>
                        <TableCell>{x.cuentaContable}</TableCell>
                        <TableCell align="right"><strong>{clp(x.monto)}</strong></TableCell>
                        <TableCell><ChipEstado estado={x.estado} /></TableCell>
                        {puedeEditar && <TableCell align="right"><Button size="small" onClick={() => abrirRelacionar([], [x.gastoId])}>Relacionar…</Button></TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )
            )}

            {pestana === 'rel' && (
              <>
                {datos.relacionados.length === 0 ? <Typography sx={{ color: COLOR.muted, py: 3, textAlign: 'center' }}>Aún no hay gastos relacionados.</Typography> : (
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Fecha</TableCell><TableCell>Presupuesto</TableCell><TableCell align="right">Monto</TableCell><TableCell>Web</TableCell><TableCell>Resultado</TableCell>{puedeEditar && <TableCell />}</TableRow></TableHead>
                    <TableBody>
                      {datos.relacionados.map((x) => (
                        <TableRow key={x.fila}>
                          <TableCell>{diaMes(x.fecha)}</TableCell>
                          <TableCell>{x.detalle || '—'}<Typography variant="caption" display="block" color="text.secondary">fila {x.fila} · {ETIQUETA_TIPO_CRUCE[x.tipoCruce] || ''}{x.grupo ? ` · junto a la fila ${x.grupo.filter((f) => f !== x.fila).join(', ')}` : ''}</Typography></TableCell>
                          <TableCell align="right"><strong>{clp(x.monto)}</strong></TableCell>
                          <TableCell>
                            {x.lineas.map((l) => <LineaWeb key={l.gastoId} l={l} />)}
                            {x.estadoWeb === 'RECHAZADO' && x.motivoRechazo && <Typography variant="caption" color="error">Rechazada: {x.motivoRechazo}</Typography>}
                          </TableCell>
                          <TableCell><ChipDif dif={x.diferencia} /></TableCell>
                          {puedeEditar && (
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              <Button size="small" color="inherit" onClick={() => setConfirmar({
                                titulo: 'Quitar relación', texto: `El gasto «${x.detalle}» volverá a «sin boleta». El cruce automático puede volver a juntarlos al recargar el presupuesto.`, boton: 'Quitar',
                                accion: () => accionSimple(() => quitarRelacion({ mes, localId: id, fila: x.fila }), 'Relación quitada.')
                              })}>Quitar</Button>
                              {x.tipoCruce !== 'manual' && (
                                <Tooltip title="Quita la relación y evita que el cruce automático vuelva a juntarlos">
                                  <Button size="small" color="inherit" onClick={() => setConfirmar({
                                    titulo: 'Desasociar', texto: `Se quita la relación de «${x.detalle}» y el cruce automático no volverá a juntarlo con esas líneas. Solo podrás relacionarlo a mano.`, boton: 'Desasociar',
                                    accion: () => accionSimple(() => quitarRelacion({ mes, localId: id, fila: x.fila, gastoIds: x.lineas.map((l) => l.gastoId), separar: true }), 'Desasociado.')
                                  })}>Desasociar</Button>
                                </Tooltip>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {datos.separados.length > 0 && (
                  <Box sx={{ mt: 3 }}>
                    <Typography fontWeight={700} fontSize={14} sx={{ mb: 1 }}>Desasociados (el cruce automático no los toca)</Typography>
                    {datos.separados.map((s) => (
                      <Box key={s.fila} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', py: 0.5, flexWrap: 'wrap', fontSize: 13 }}>
                        <span>{diaMes(s.fecha)} · {s.detalle} · <strong>{clp(s.monto)}</strong></span>
                        <span style={{ color: COLOR.muted }}>no se junta con: {s.web.map(linea).join(', ') || 'líneas que ya no están'}</span>
                        {puedeEditar && <Button size="small" onClick={() => accionSimple(() => quitarRelacion({ mes, localId: id, fila: s.fila, deshacerSeparar: true }), 'Se permite de nuevo el cruce automático.')}>Deshacer</Button>}
                      </Box>
                    ))}
                  </Box>
                )}
              </>
            )}

            {pestana === 'na' && (
              <>
                {datos.noAplicaCuentas.length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" sx={{ mb: 0.5 }}>Cuentas de este local que no necesitan boleta (todos los meses):</Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {datos.noAplicaCuentas.map((c) => (
                        <Chip key={c} label={c} onDelete={puedeEditar ? () => setConfirmar({
                          titulo: 'Volver a exigir boleta', texto: `La cuenta «${c}» volverá a necesitar boleta en todos los meses de este local.`, boton: 'Confirmar',
                          accion: () => accionSimple(() => marcarNoAplica({ mes, localId: id, tipo: 'cuenta', cuenta: c, quitar: true }), 'Cuenta actualizada.')
                        }) : undefined} />
                      ))}
                    </Box>
                  </Box>
                )}
                {datos.noAplica.length === 0 ? <Typography sx={{ color: COLOR.muted, py: 3, textAlign: 'center' }}>No hay gastos marcados como «no aplica».</Typography> : (
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Fecha</TableCell><TableCell>Detalle</TableCell><TableCell>Cuenta</TableCell><TableCell align="right">Monto</TableCell><TableCell>Por</TableCell>{puedeEditar && <TableCell />}</TableRow></TableHead>
                    <TableBody>
                      {datos.noAplica.map((x) => (
                        <TableRow key={x.fila}>
                          <TableCell>{diaMes(x.fecha)}</TableCell><TableCell>{x.detalle || '—'}</TableCell><TableCell>{x.cuenta}</TableCell>
                          <TableCell align="right">{clp(x.monto)}</TableCell><TableCell>{x.por === 'cuenta' ? 'Toda la cuenta' : 'Este gasto'}</TableCell>
                          {puedeEditar && <TableCell align="right">{x.por === 'gasto' && <Button size="small" onClick={() => accionSimple(() => marcarNoAplica({ mes, localId: id, tipo: 'gasto', fila: x.fila, quitar: true }), 'Vuelve a necesitar boleta.')}>Exigir boleta</Button>}</TableCell>}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </>
            )}
          </Tarjeta>
        </>
      )}

      <Menu anchorEl={menu && menu.ancla} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => { const x = menu.fila; setMenu(null); accionSimple(() => marcarNoAplica({ mes, localId: id, tipo: 'gasto', fila: x.fila }), 'Marcado como «no aplica».'); }}>Este gasto no necesita boleta</MenuItem>
        <MenuItem onClick={() => {
          const x = menu.fila; setMenu(null);
          setConfirmar({
            titulo: 'Cuenta sin boleta', texto: `Todos los gastos de la cuenta «${x.cuenta}» de este local dejarán de pedir boleta, en todos los meses.`, boton: 'Confirmar',
            accion: () => accionSimple(() => marcarNoAplica({ mes, localId: id, tipo: 'cuenta', cuenta: x.cuenta }), 'Cuenta marcada como «no aplica».')
          });
        }}>Toda la cuenta «{menu && menu.fila.cuenta}» no necesita boleta</MenuItem>
      </Menu>

      <DialogRelacionar
        abierto={!!dialogo} datos={datos} filasIniciales={dialogo ? dialogo.filas : []} idsIniciales={dialogo ? dialogo.ids : []}
        onCerrar={() => setDialogo(null)} onConfirmar={confirmarRelacion} ocupado={ocupado} error={errorDialogo}
      />
      <Dialog open={borrando} onClose={() => setBorrando(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Borrar el presupuesto de este local</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Se borran los datos del presupuesto de {datos.local.nombre} en {nombreMes(mes)} (gastos leídos del Excel, cruce y alertas). Los gastos de la web y tu archivo Excel no se tocan.
          </Typography>
          <FormControlLabel control={<Checkbox checked={decisiones} onChange={(e) => setDecisiones(e.target.checked)} />} label="También borrar mis relaciones a mano y los «no aplica» de gastos de este mes" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBorrando(false)}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={confirmarBorrado}>Borrar</Button>
        </DialogActions>
      </Dialog>
      <Confirmar pedido={confirmar} ocupado={ocupado} onCancelar={() => setConfirmar(null)} onConfirmar={async () => { const a = confirmar.accion; setConfirmar(null); await a(); }} />
    </Box>
  );
}
