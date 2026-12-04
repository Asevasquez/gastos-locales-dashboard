import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { obtenerMisPendientes } from '../services/conciliacion';
import { describirError } from '../utils/errores';
import { diaMes, mesActual, mesesRecientes, nombreMes } from '../utils/conciliacion';
import { COLOR, Cargando, Tarjeta, clp } from '../components/dashboard/comunes';

// Para el administrador: los gastos que el analista vio en el presupuesto de su local y que aún no tienen boleta en la web.
export default function PendientesPresupuestoPage() {
  const [mes, setMes] = useState(mesActual());
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setDatos(null);
    setError('');
    obtenerMisPendientes(mes).then((d) => { if (!cancelado) setDatos(d); }).catch((e) => { if (!cancelado) setError(describirError(e)); });
    return () => { cancelado = true; };
  }, [mes, recarga]);

  const meses = [...new Set([mes, ...mesesRecientes(6)])].sort().reverse();
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={800}>Gastos sin boleta</Typography>
          <Typography variant="body2" color="text.secondary">Estos gastos están en el presupuesto de tu local pero no tienen boleta en la web. Súbelos como un gasto nuevo.</Typography>
        </Box>
        <TextField select size="small" label="Mes" value={mes} onChange={(e) => setMes(e.target.value)} sx={{ minWidth: 170 }}>
          {meses.map((m) => <MenuItem key={m} value={m}>{nombreMes(m)}</MenuItem>)}
        </TextField>
      </Box>
      {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => setRecarga((n) => n + 1)}>Reintentar</Button>}>{error}</Alert>}
      {!error && !datos && <Cargando />}
      {datos && datos.locales.map((l) => (
        <Tarjeta key={l.localId} titulo={l.nombre} subtitulo={l.sinDatos ? 'El analista aún no ha cargado el presupuesto de este mes.' : `${l.n} sin boleta · ${clp(l.total)}`} sx={{ mb: 2 }}>
          {!l.sinDatos && (l.n === 0 ? <Typography sx={{ color: COLOR.verde }}>No te falta ninguna boleta.</Typography> : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Fecha</TableCell><TableCell>Detalle</TableCell><TableCell>Cuenta</TableCell><TableCell align="right">Monto</TableCell></TableRow></TableHead>
              <TableBody>{l.pendientes.map((p) => <TableRow key={p.fila}><TableCell>{diaMes(p.fecha)}</TableCell><TableCell>{p.detalle || '—'}</TableCell><TableCell>{p.cuenta}</TableCell><TableCell align="right"><strong>{clp(p.monto)}</strong></TableCell></TableRow>)}</TableBody>
            </Table>
          ))}
        </Tarjeta>
      ))}
    </Box>
  );
}
