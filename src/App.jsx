import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import GastosPage from './pages/GastosPage';
import NuevoGastoPage from './pages/NuevoGastoPage';
import CatalogoPage from './pages/CatalogoPage';
import LocalesPage from './pages/LocalesPage';
import UsuariosPage from './pages/UsuariosPage';
import ConciliacionPage from './pages/ConciliacionPage';
import ConciliacionLocalPage from './pages/ConciliacionLocalPage';
import PendientesPresupuestoPage from './pages/PendientesPresupuestoPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <RutaProtegida>
                <Layout />
              </RutaProtegida>
            }
          >
            <Route path="/gastos" element={<GastosPage />} />
            <Route
              path="/gastos/nuevo"
              element={
                <RutaProtegida rolesPermitidos={['ADMINISTRADOR', 'MASTER']}>
                  <NuevoGastoPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/gastos/:id/corregir"
              element={
                <RutaProtegida rolesPermitidos={['ADMINISTRADOR', 'MASTER']}>
                  <NuevoGastoPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/conciliacion"
              element={
                <RutaProtegida rolesPermitidos={['ANALISTA', 'GERENCIA', 'MASTER']}>
                  <ConciliacionPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/conciliacion/:id"
              element={
                <RutaProtegida rolesPermitidos={['ANALISTA', 'GERENCIA', 'MASTER']}>
                  <ConciliacionLocalPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/sin-boleta"
              element={
                <RutaProtegida rolesPermitidos={['ADMINISTRADOR', 'MASTER']}>
                  <PendientesPresupuestoPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/catalogo"
              element={
                <RutaProtegida rolesPermitidos={['MASTER']}>
                  <CatalogoPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/locales"
              element={
                <RutaProtegida rolesPermitidos={['MASTER']}>
                  <LocalesPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/usuarios"
              element={
                <RutaProtegida rolesPermitidos={['MASTER']}>
                  <UsuariosPage />
                </RutaProtegida>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/gastos" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
