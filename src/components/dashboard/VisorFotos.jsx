import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, FormControlLabel, TextField, Typography
} from '@mui/material';
import { reabrirBoletas } from '../../services/revision';
import { decidirBoletasFotos } from '../../services/revisionFotos';
import { GRUPOS, POR_PAGINA_GALERIA, TIPOS, fechaDMA, plata, siguienteSinDecidir } from '../../utils/revisionFotos';
import { describirError } from '../../utils/errores';
import { COLOR } from './comunes';

const UI_INICIAL = { foto: 0, giro: 0, grande: false, contacto: null, faltaContacto: false, rechazando: false };
const Tecla = ({ children }) => (
  <Box component="kbd" sx={{ font: '11px ui-monospace, Consolas, monospace', border: `1px solid ${COLOR.linea}`, borderRadius: '4px', px: 0.6, ml: 0.5, bgcolor: COLOR.pista, color: COLOR.ink }}>{children}</Box>
);
const COLOR_CHIP = { ok: 'success', bad: 'error', warn: 'warning', neutro: 'default' };
const Regla = ({ titulo, chip, color }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 1, alignItems: 'center', py: 0.75, borderBottom: `1px solid ${COLOR.linea}`, fontSize: 13 }}>
    <b>{titulo}</b><Box><Chip size="small" label={chip} color={COLOR_CHIP[color]} variant={color === 'neutro' ? 'outlined' : 'filled'} /></Box>
  </Box>
);

// Revisión a pantalla completa de un grupo de boletas. Nada se decide sin el clic de la persona; al decidir pasa sola a la siguiente y se puede
// deshacer la última. Teclas: A aprobar · R rechazar (1-9 motivo, Enter confirma) · S/N contacto · G girar · Z agrandar · ← → · Esc.
export default function VisorFotos({ grupo, documentos, total, motivos, filtroTexto, onCerrar }) {
  const [L, setL] = useState(documentos);
  const [i, setI] = useState(0);
  const [ui, setUi] = useState(UI_INICIAL);
  const [motivo, setMotivo] = useState(documentos[0]?.motivo || '');
  const [galeria, setGaleria] = useState(grupo === 'lista');
  const [excluidas, setExcluidas] = useState(() => new Set());
  const [pagina, setPagina] = useState(0);
  const [historial, setHistorial] = useState([]);
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(0);
  const Lref = useRef(L);
  Lref.current = L;

  const x = L[i];
  const quedan = L.filter((d) => !d.decision).length;

  const irA = useCallback((idx) => {
    setI(idx);
    setUi(UI_INICIAL);
    setMotivo(Lref.current[idx]?.motivo || '');
  }, []);
  const mover = (paso) => {
    let k = i;
    do k += paso; while (L[k]?.decision);
    if (L[k]) irA(k);
  };
  const trasDecidir = (lista, desde) => { const k = siguienteSinDecidir(lista, desde); irA(k >= 0 ? k : lista.length); };

  async function decidir(items, decision, motivoDecision) {
    const ids = new Set(items.map((d) => d.id));
    const unaSola = items.length === 1 && !galeria;
    const nueva = Lref.current.map((d) => (ids.has(d.id) ? { ...d, decision: { decision, motivo: motivoDecision } } : d));
    Lref.current = nueva;
    setL(nueva);
    setEnviando((n) => n + 1);
    setAviso(null);
    if (unaSola) trasDecidir(nueva, i);
    let r;
    try {
      r = await decidirBoletasFotos({ decision, motivo: motivoDecision, documentos: items.map((d) => ({ id: d.id, version: d.version })) });
    } catch (e) {
      r = { hechos: [], omitidos: [], error: describirError(e) };
    }
    setEnviando((n) => n - 1);
    const hechos = new Set(r.hechos || []);
    // lo que no se pudo decidir vuelve a quedar por decidir
    setL((prev) => prev.map((d) => (ids.has(d.id) && !hechos.has(d.id) ? { ...d, decision: undefined } : d)));
    if (hechos.size > 0) setHistorial((h) => [...h, ...r.hechos]);
    const omitidos = r.omitidos || [];
    const fallo = r.error || (omitidos.length ? `${omitidos.length === 1 ? `N° ${items.find((d) => d.id === omitidos[0].id)?.n_documento ?? ''} no se envió` : `${omitidos.length} no se enviaron`}: ${omitidos[0].error}` : '');
    setAviso(fallo ? { tipo: 'error', texto: fallo }
      : { tipo: 'success', texto: items.length === 1 ? `${decision === 'APROBAR' ? 'Aprobado' : 'Rechazado'} n° ${items[0].n_documento ?? ''}` : `${hechos.size} aprobadas` });
  }

  async function deshacer() {
    const id = historial[historial.length - 1];
    const d = L.find((y) => y.id === id);
    if (!d || enviando) return;
    setEnviando((n) => n + 1);
    try {
      await reabrirBoletas({ documentos: [id] });
      setHistorial((h) => h.slice(0, -1));
      const nueva = Lref.current.map((y) => (y.id === id ? { ...y, decision: undefined } : y));
      Lref.current = nueva;
      setL(nueva);
      setAviso({ tipo: 'success', texto: `N° ${d.n_documento ?? ''} volvió a pendiente` });
      if (!galeria) irA(nueva.findIndex((y) => y.id === id));
    } catch (e) {
      setAviso({ tipo: 'error', texto: describirError(e) });
    } finally {
      setEnviando((n) => n - 1);
    }
  }

  const accion = (a) => {
    if (!x) return;
    if (a === 'giro') return setUi((u) => ({ ...u, giro: (u.giro + 90) % 360 }));
    if (a === 'zoom') return setUi((u) => ({ ...u, grande: !u.grande }));
    if (x.decision) return;
    if (a === 'si' || a === 'no') {
      if (a === 'no') setMotivo(motivos.find((m) => m.includes('contacto')) || '');
      return setUi((u) => ({ ...u, contacto: a === 'si', faltaContacto: false, rechazando: a === 'no' ? true : u.rechazando }));
    }
    if (a === 'aprobar') {
      if (x.tipo === 'mano' && ui.contacto === null) { setUi((u) => ({ ...u, faltaContacto: true })); return setAviso({ tipo: 'warning', texto: 'Responde primero si trae contacto' }); }
      return decidir([x], 'APROBAR', '');
    }
    if (a === 'rechazar') {
      if (!ui.rechazando) return setUi((u) => ({ ...u, rechazando: true }));
      if (!motivo.trim()) return setAviso({ tipo: 'warning', texto: 'Elige o escribe el motivo' });
      return decidir([x], 'RECHAZAR', motivo.trim());
    }
    return undefined;
  };

  const cerrar = () => {
    if (enviando && !window.confirm('Todavía se está enviando una decisión. ¿Cerrar igual?')) return;
    onCerrar(historial.length > 0);
  };

  // Las teclas usan siempre el estado más reciente
  const ultimo = useRef();
  ultimo.current = { accion, mover, ui, galeria, motivos, x, cerrar };
  useEffect(() => {
    const alTeclear = (e) => {
      const c = ultimo.current;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const enTexto = e.target && e.target.tagName === 'INPUT' && e.target.type === 'text';
      if (e.key === 'Escape') {
        e.preventDefault();
        if (c.ui.rechazando) setUi((u) => ({ ...u, rechazando: false }));
        else c.cerrar();
        return;
      }
      if (c.galeria) return;
      if (e.key === 'Enter' && c.ui.rechazando) { e.preventDefault(); c.accion('rechazar'); return; }
      if (enTexto) return;
      const k = e.key.toLowerCase();
      if (c.ui.rechazando && /^[1-9]$/.test(k) && c.motivos[k - 1]) { e.preventDefault(); setMotivo(c.motivos[k - 1]); return; }
      const f = {
        a: () => c.accion('aprobar'), r: () => c.accion('rechazar'), g: () => c.accion('giro'), z: () => c.accion('zoom'),
        arrowright: () => c.mover(1), arrowleft: () => c.mover(-1),
        s: () => c.x?.tipo === 'mano' && c.accion('si'), n: () => c.x?.tipo === 'mano' && c.accion('no')
      }[k];
      if (f) { e.preventDefault(); f(); }
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, []);

  // la foto siguiente queda lista
  useEffect(() => {
    const y = L.slice(i + 1).find((d) => !d.decision);
    if (y && y.fotos.length) { const im = new Image(); im.src = y.fotos[0]; }
  }, [i, L]);

  const pendientes = useMemo(() => L.filter((d) => !d.decision), [L]);
  const maxPagina = Math.max(0, Math.ceil(pendientes.length / POR_PAGINA_GALERIA) - 1);
  const paginaActual = Math.min(pagina, maxPagina);
  const enPagina = pendientes.slice(paginaActual * POR_PAGINA_GALERIA, (paginaActual + 1) * POR_PAGINA_GALERIA);
  const aAprobar = enPagina.filter((d) => !excluidas.has(d.id));
  const meta = GRUPOS[grupo];

  const cabecera = (
    <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', px: 2, py: 1.25, bgcolor: '#fff', borderBottom: `1px solid ${COLOR.linea}` }}>
      <Typography fontWeight={700}>{meta ? meta.titulo : 'Sin leer'}</Typography>
      <Typography variant="body2" color="text.secondary">{quedan} por decidir{total > L.length ? ` (hay ${total - L.length} más; se cargan al cerrar)` : ` de ${L.length}`}{filtroTexto ? ` · ${filtroTexto}` : ''}</Typography>
      {enviando > 0 && <Typography variant="body2" color="text.secondary">Enviando…</Typography>}
      {aviso && <Chip size="small" color={aviso.tipo === 'success' ? 'success' : aviso.tipo === 'error' ? 'error' : 'warning'} label={aviso.texto} sx={{ maxWidth: 520 }} />}
      <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
        {historial.length > 0 && <Button size="small" variant="outlined" onClick={deshacer} disabled={enviando > 0}>Deshacer la última</Button>}
        {grupo === 'lista' && <Button size="small" variant="outlined" onClick={() => { if (galeria && L[i]?.decision) trasDecidir(L, i); setGaleria((g) => !g); }}>{galeria ? 'Ver de a una' : 'Ver todas juntas'}</Button>}
        <Button size="small" variant="contained" onClick={cerrar}>Cerrar</Button>
      </Box>
    </Box>
  );

  const vacio = <Box sx={{ p: 6, textAlign: 'center', color: COLOR.muted }}>{grupo === 'lista' && galeria ? 'No quedan boletas listas por aprobar.' : 'No quedan documentos por decidir en este grupo.'}</Box>;

  const vistaGaleria = enPagina.length === 0 ? vacio : (
    <>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', px: 2, py: 1.25, bgcolor: '#fff', borderBottom: `1px solid ${COLOR.linea}` }}>
        <Button variant="contained" color="success" disabled={aAprobar.length === 0 || enviando > 0}
          onClick={() => { if (window.confirm(`¿Aprobar ${aAprobar.length} boletas por ${plata(aAprobar.reduce((a, d) => a + d.total, 0))}?`)) decidir(aAprobar, 'APROBAR', ''); }}>
          Aprobar estas {aAprobar.length} ({plata(aAprobar.reduce((a, d) => a + d.total, 0))})
        </Button>
        <Typography variant="body2" color="text.secondary">Desmarca las que no quieras aprobar. Clic en la foto para verla grande.</Typography>
        <Box sx={{ ml: 'auto', display: 'flex', gap: 1, alignItems: 'center' }}>
          <Typography variant="body2">Página {paginaActual + 1} de {maxPagina + 1}</Typography>
          <Button size="small" variant="outlined" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}>Anterior</Button>
          <Button size="small" variant="outlined" disabled={paginaActual >= maxPagina} onClick={() => setPagina(paginaActual + 1)}>Siguiente</Button>
        </Box>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', p: 2, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 1.5, alignContent: 'start', gridAutoRows: 'max-content' }}>
        {enPagina.map((d) => {
          const fuera = excluidas.has(d.id);
          return (
            <Box key={d.id} sx={{ border: `2px solid ${fuera ? COLOR.linea : COLOR.verde}`, borderRadius: 2, bgcolor: '#fff', overflow: 'hidden', opacity: fuera ? 0.55 : 1 }}>
              <Box component="img" loading="lazy" src={d.fotos[0]} alt={`Boleta ${d.folio}`} onClick={() => { setGaleria(false); irA(L.findIndex((y) => y.id === d.id)); }}
                sx={{ width: '100%', height: 250, objectFit: 'contain', bgcolor: '#12151c', display: 'block', cursor: 'zoom-in' }} />
              <FormControlLabel sx={{ m: 0, px: 1, py: 0.5, alignItems: 'flex-start' }}
                control={<Checkbox size="small" checked={!fuera} onChange={(e) => setExcluidas((prev) => { const n = new Set(prev); if (e.target.checked) n.delete(d.id); else n.add(d.id); return n; })} />}
                label={<Typography variant="body2"><b>{plata(d.total)}</b> · {d.local}<br />{fechaDMA(d.fecha)} · folio {d.folio}<br /><Typography component="span" variant="caption" color="text.secondary">{d.lineas.map((l) => l.motivo || l.producto).join(', ')}</Typography></Typography>} />
            </Box>
          );
        })}
      </Box>
    </>
  );

  const tot = x ? (x.totales_leidos || []).filter((v) => v !== x.total) : [];
  const mano = x?.tipo === 'mano';
  const vistaDoc = !x ? vacio : (
    <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 410px' }, gridTemplateRows: { xs: '45vh 1fr', md: '1fr' } }}>
      <Box sx={{ position: 'relative', overflow: 'auto', bgcolor: '#12151c', display: 'flex' }}>
        <Box sx={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 0.75, flexWrap: 'wrap', zIndex: 2 }}>
          <Button size="small" variant="contained" color="inherit" onClick={() => accion('giro')}>Girar<Tecla>G</Tecla></Button>
          <Button size="small" variant="contained" color="inherit" onClick={() => accion('zoom')}>{ui.grande ? 'Ajustar' : 'Agrandar'}<Tecla>Z</Tecla></Button>
          {x.fotos.length > 1 && x.fotos.map((_, n) => (
            <Button key={n} size="small" variant={n === ui.foto ? 'contained' : 'outlined'} color="inherit" onClick={() => setUi((u) => ({ ...u, foto: n, giro: 0 }))}>Foto {n + 1}</Button>
          ))}
        </Box>
        {x.fotos.length > 0 ? (
          <Box component="img" key={`${x.id}-${ui.foto}`} src={x.fotos[ui.foto]} alt={`Documento ${x.folio}`} onClick={() => accion('zoom')}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            sx={{ m: 'auto', display: 'block', transform: ui.giro ? `rotate(${ui.giro}deg)` : 'none', cursor: ui.grande ? 'zoom-out' : 'zoom-in',
              ...(ui.grande ? {} : { maxWidth: '100%', maxHeight: '100%' }) }} />
        ) : <Box sx={{ m: 'auto', color: '#d6dde8', p: 3 }}>Este gasto no tiene foto.</Box>}
      </Box>
      <Box sx={{ overflow: 'auto', bgcolor: '#fff', borderLeft: { md: `1px solid ${COLOR.linea}` }, p: 2 }}>
        <Typography variant="body2" color="text.secondary">{x.local} · n° {x.n_documento ?? '–'} · {i + 1} de {L.length}</Typography>
        <Typography sx={{ fontSize: 26, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{plata(x.total)}</Typography>
        <Typography variant="body2">{fechaDMA(x.fecha)} · folio {x.folio || 'sin folio'} · {(x.medio || '').toLowerCase()}</Typography>
        <Box sx={{ my: 1 }}>
          {x.lineas.map((l, k) => (
            <Typography key={k} variant="body2">{l.producto}{l.motivo && l.motivo !== l.producto ? <Typography component="span" variant="body2" color="text.secondary"> · {l.motivo}</Typography> : null}{x.lineas.length > 1 ? <b> {plata(l.monto)}</b> : null}</Typography>
          ))}
          <Typography variant="caption" color="text.secondary">cuenta {[...new Set(x.lineas.map((l) => l.cuenta))].join(', ')} · subió {x.subido_por} el {fechaDMA(x.subido)}</Typography>
        </Box>
        {x.veces_rechazado > 0 && <Alert severity="warning" sx={{ mb: 1 }}>Reenviado después de un rechazo{x.rechazo_anterior ? `: «${x.rechazo_anterior}»` : ''}.</Alert>}
        {x.decision && <Alert severity={x.decision.decision === 'APROBAR' ? 'success' : 'error'} sx={{ mb: 1 }}>{x.decision.decision === 'APROBAR' ? 'Aprobado' : `Rechazado: ${x.decision.motivo}`}</Alert>}
        {x.grupo === 'sin_leer' && <Alert severity="info" sx={{ mb: 1 }}>Esta foto todavía no se ha leído: mírala y decide tú.</Alert>}
        {(x.problemas || []).map((p) => <Alert key={p} severity="error" sx={{ mb: 1, py: 0 }}>{p}</Alert>)}
        {x.tipo && (
          <>
            <Regla titulo="Documento" chip={TIPOS[x.tipo] || x.tipo} color={x.tipo === 'boleta' ? 'ok' : x.tipo === 'sin_doc' ? 'bad' : 'warn'} />
            <Regla titulo="Monto" chip={x.monto_ok || x.suma_ok ? (x.suma_ok ? 'la suma coincide' : 'coincide') : tot.length ? `leyó ${tot.slice(0, 4).map(plata).join(', ')}` : 'no se pudo leer'} color={x.monto_ok || x.suma_ok ? 'ok' : tot.length ? 'bad' : 'warn'} />
            <Regla titulo="Fecha" chip={x.madrugada ? `madrugada del turno (${fechaDMA(x.fecha_leida)})` : x.fecha_ok ? 'coincide' : x.fecha_leida ? `leyó ${fechaDMA(x.fecha_leida)}` : 'no se pudo leer'} color={x.fecha_ok ? 'ok' : x.fecha_leida ? 'bad' : 'warn'} />
            <Regla titulo="Folio" chip={x.folio_ok ? 'coincide' : 'no se encontró en la foto'} color={x.folio_ok ? 'ok' : 'warn'} />
            <Regla titulo="Contacto" chip={x.contacto ? 'trae teléfono o correo' : mano ? 'no se pudo leer' : 'no se ve'} color={x.contacto ? 'ok' : mano ? 'warn' : 'neutro'} />
          </>
        )}
        {!x.decision && (
          <>
            {mano && (
              <Box sx={{ border: `1px solid ${COLOR.ambar}`, bgcolor: '#FFF6E5', borderRadius: 2, p: 1.25, my: 1.5, outline: ui.faltaContacto ? `2px solid ${COLOR.rojo}` : 'none' }}>
                <Typography variant="body2">¿El comprobante trae un dato de contacto?</Typography>
                <Box sx={{ display: 'flex', gap: 1, mt: 0.75 }}>
                  <Button size="small" variant={ui.contacto === true ? 'contained' : 'outlined'} onClick={() => accion('si')}>Sí<Tecla>S</Tecla></Button>
                  <Button size="small" variant={ui.contacto === false ? 'contained' : 'outlined'} onClick={() => accion('no')}>No<Tecla>N</Tecla></Button>
                </Box>
              </Box>
            )}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, my: 1.5 }}>
              <Button variant="contained" color="success" sx={{ py: 1.5 }} onClick={() => accion('aprobar')}>Aprobar<Tecla>A</Tecla></Button>
              <Button variant="contained" color="error" sx={{ py: 1.5 }} onClick={() => accion('rechazar')}>{ui.rechazando ? 'Confirmar rechazo' : 'Rechazar'}<Tecla>{ui.rechazando ? 'Enter' : 'R'}</Tecla></Button>
            </Box>
            {ui.rechazando ? (
              <>
                <Box sx={{ display: 'grid', gap: 0.5, my: 1 }}>
                  {motivos.map((m, k) => (
                    <Button key={m} size="small" variant="outlined" color={m === motivo ? 'error' : 'inherit'} onClick={() => setMotivo(m)} sx={{ justifyContent: 'flex-start', textTransform: 'none', bgcolor: m === motivo ? '#FBE3E3' : 'transparent' }}>
                      <Tecla>{k + 1}</Tecla>&nbsp;{m}
                    </Button>
                  ))}
                </Box>
                <TextField size="small" fullWidth value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo que verá el local" inputProps={{ maxLength: 300, 'aria-label': 'Motivo del rechazo' }} />
              </>
            ) : x.motivo ? <Typography variant="caption" color="text.secondary">Motivo sugerido si la rechazas: {x.motivo}</Typography> : null}
          </>
        )}
        <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
          <Button size="small" variant="outlined" onClick={() => mover(-1)}>Anterior<Tecla>←</Tecla></Button>
          <Button size="small" variant="outlined" onClick={() => mover(1)}>Saltar<Tecla>→</Tecla></Button>
        </Box>
        {x.texto !== undefined && (
          <Box component="details" sx={{ mt: 2 }}>
            <Box component="summary" sx={{ color: COLOR.muted, cursor: 'pointer' }}>Texto que leyó el PC</Box>
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{x.texto || 'nada'}</Typography>
          </Box>
        )}
      </Box>
    </Box>
  );

  return (
    <Dialog open fullScreen onClose={(e, razon) => { if (razon === 'escapeKeyDown') return; cerrar(); }} disableEscapeKeyDown>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#F7F5F0' }}>
        {cabecera}
        {galeria ? vistaGaleria : vistaDoc}
      </Box>
    </Dialog>
  );
}
