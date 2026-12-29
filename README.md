# Gastos de Locales — Dashboard

Dashboard React/Vite/MUI para analistas y master: revisión de gastos, estadísticas,
desglose por cuenta contable, carga del catálogo de ítems (Excel), y administración
de locales/usuarios (solo MASTER).

## Setup

```bash
npm install
cp .env.example .env   # completar VITE_API_URL con la URL del backend
npm run dev
```

## Estructura

- `src/pages/GastosPage.jsx` — pantalla principal con 4 pestañas y filtros comunes: Mes/Semana
  (la semana va de lunes a domingo a partir de cualquier día elegido), selector de locales con
  checkboxes (se aplica con el botón Aplicar) y medio de pago. Exporta a Excel respetando los
  filtros, con las columnas: ID LOCAL, NOMBRE LOCAL, FECHA, ITEM, DETALLE (cantidad + unidad -
  motivo), MONTO, ESTATUS, ESTE MES, ITEM (= cuenta contable en mayúsculas), RATIO, CUENTA CONTABLE,
  MES, MEDIO DE PAGO, FOLIO y CORRELATIVO (las dos últimas, al final; FOLIO es el número impreso en la boleta y queda vacío
  en los gastos anteriores a los folios; CORRELATIVO es el número que asigna el sistema a cada boleta, igual en todos sus productos). ESTATUS y ESTE MES quedan en blanco. ID LOCAL es el "Código externo" del
  local (editable en la pantalla Locales); queda vacío si no tiene uno cargado.
  - **Resumen** (`components/dashboard/ResumenVista.jsx`): KPIs con variación vs período anterior,
    local con mayor gasto, evolución diaria, ranking, composición por categoría, medio de pago,
    marca, y cuentas contables vs período anterior (o vs promedio de 3 períodos).
  - **Locales** (`LocalesVista.jsx`): tabla comparativa ordenable, variación y concentración.
  - **Control** (`ControlVista.jsx`): alertas (atípicos, sin actividad, motivos cortos, editados),
    precio unitario entre locales y efectivo por local.
  - **Detalle** (`DetalleVista.jsx`): lista de gastos con motivo. En la columna Acciones, al lado de la boleta,
    está el botón de eliminar (pide un motivo obligatorio). MASTER elimina cualquier gasto; ADMINISTRADOR solo
    los que subió él, en el mes en que los subió. Carga todos los gastos del período y pagina en el navegador.
  - El Detalle muestra el **N°** (correlativo) de cada boleta y el **folio** de cada gasto y, si la boleta trae varios productos, "Documento de N
    productos". Se puede buscar por folio.
  - El Detalle avisa cuando hay gastos que parecen repetidos (mismo local, usuario, fecha, ítem, cantidad, monto,
    medio de pago, motivo y folio): los marca como "Repetido ×N", muestra cuánto sobraría y permite ver solo esos para
    eliminar los que sobren (`utils/duplicados.js`). Es una pista: puede haber compras idénticas reales.
  - **Historial** (`HistorialVista.jsx`): cada gasto subido o eliminado, con fecha y hora, quién lo hizo, el
    motivo de la eliminación y la boleta (que se conserva). Filtra por período, locales y medio de pago.
- `src/utils/fechas.js` — fechas del día en hora local; la fecha de un gasto se lee en UTC.
- `src/pages/NuevoGastoPage.jsx` — **Nuevo gasto** (menú "Nuevo gasto", solo ADMINISTRADOR y MASTER): ingreso de gastos
  desde la web, igual que en la app. Se registra una **boleta o factura** con N° de documento o folio (obligatorio),
  fecha (hoy o anterior), medio de pago y de **1 a 3 fotos** (JPG, PNG o WEBP, también varias a la vez; el navegador reduce
  cada una a máx. 1600 px antes de subirla; cada foto se sube una sola vez aunque haya que reintentar),
  y uno o más **productos** (cada uno con **categoría** y **cuenta contable** elegidas de una lista, el **ítem escrito** —qué se compró o a qué corresponde—, cantidad, unidad, monto y motivo; el motivo se
  precarga con el del producto anterior y Enter en "Motivo" agrega el producto). Con varios locales hay que elegir uno.
  Al guardar se muestra el número correlativo de la boleta. Mismas protecciones que la app: clave única por boleta
  (un doble clic o reintento no duplica), la foto no se vuelve a subir en un reintento, y si el folio ya existe en ese
  local se pregunta si es otro documento. Si hay datos escritos, el navegador avisa antes de cerrar o recargar la pestaña.
  Reglas puras en `utils/documento.js`, foto en `utils/fotos.js`.
- `src/components/dashboard/VisorBoleta.jsx` — visor de la boleta: muestra todas sus fotos (1 a 3), numeradas, cada una con
  enlace para abrirla en otra pestaña. Lo abren Detalle, Historial y Control; el ícono de la boleta muestra cuántas fotos tiene.
- **Revisión de gastos** (aprobar / rechazar), en la página Gastos:
  - Pestaña **Revisión** (ANALISTA, GERENCIA, MASTER): cola de boletas pendientes, con productos, total y fotos. Se aprueba o se
    rechaza cada boleta (el rechazo pide un motivo de al menos 5 caracteres) o se aprueban varias a la vez. No aparece lo que
    subió quien mira. `components/dashboard/RevisionVista.jsx`.
  - Pestaña **Por corregir** (ADMINISTRADOR, MASTER): las boletas rechazadas que subió quien mira, con el motivo y el botón
    **Corregir boleta**, que abre `/gastos/:id/corregir`: la misma pantalla de ingreso, cargada con la boleta (local fijo, fotos
    que ya estaban, productos editables en su lugar, quitar o agregar). Al enviarla vuelve a revisión.
  - **Respuestas rápidas al rechazar**: *Falta documento válido, Montos no coinciden, Fecha no coincide, Faltan datos de contacto,
    Sin foto de respaldo* (se marcan una o varias) más un comentario opcional; el motivo final une todo y es lo que ve quien subió la boleta.
  - Contadores en las pestañas y avisos. **Detalle**: columna y filtro de estado (por defecto "Vigentes", sin rechazados), motivo
    del rechazo, y botones Corregir y Reabrir revisión. **Historial**: eventos aprobado, rechazado, corregido y reabierto.
  - **Exportar a Excel**: el botón pregunta qué estados incluir (pendientes, aprobados y rechazados, todos por defecto); el archivo trae
    **ESTADO**, el motivo del rechazo, quién revisó y cuándo, y el rastro de las modificaciones: **MODIFICADO** (Sí / No), **FECHA MODIFICACION**,
    **VECES RECHAZADO** y **MOTIVO RECHAZO ANTERIOR**. Así un gasto corregido y luego aprobado se distingue de uno que nunca se tocó, aunque ambos
    digan "Aprobado". El Detalle y la cola de revisión también lo marcan ("Corregida tras un rechazo" / "Modificada"). En la pestaña **Historial** el mismo botón exporta los movimientos
    (subido, eliminado, aprobado, rechazado, corregido, reabierto) con quién los hizo y por qué.
  - **Visor de la boleta** con **zoom** (botones, rueda del mouse o doble clic), arrastre para mover la foto ampliada y **giro** de 90°
    a cada lado, por foto (`components/dashboard/VisorBoleta.jsx`).
  - **Confirmación antes de guardar**: "Se agregará un gasto por el monto $5.543" (Sí / No); también al enviar una corrección.
  - Los montos se escriben sin puntos y se ven con **separador de miles** (se guardan como números enteros).
- `src/pages/CatalogoPage.jsx` — MASTER sube el Excel del catálogo (ITEM, DETALLE
  opcional, RATIO, CUENTA CONTABLE); reemplaza lo que antes era la sincronización
  con Bsale.
- `src/pages/LocalesPage.jsx` / `UsuariosPage.jsx` — CRUD completo, solo MASTER.
- `src/components/Layout.jsx` — sidebar, ítems de nav filtrados por rol.

## Ver la boleta/factura

En la tabla de "Últimos gastos" cada fila tiene un ícono de recibo que abre un modal
con la imagen completa (`fotoBoletaUrl`).

## Pendiente

- **Seguridad de `/uploads`**: las fotos de boletas siguen siendo estáticas y públicas
  por URL (nombre de archivo no adivinable, pero sin requerir sesión para verlo).
- **ESTATUS / ESTE MES** en la exportación: quedan en blanco porque no está claro qué
  debían contener en la planilla de referencia — si tienen un propósito específico
  (fórmulas, estado de conciliación, etc.), hay que definirlo y agregarlo.

## Presupuesto vs web (conciliación)

- **/conciliacion** (ANALISTA, GERENCIA, MASTER): resumen por local y mes. **/conciliacion/:id**: carga del Excel del presupuesto (se lee solo la hoja GASTOS, en el navegador, con `src/utils/presupuestoExcel.js`) y relación manual: sin boleta, solo en la web, relacionados y «no aplica».
- **/sin-boleta** (ADMINISTRADOR, MASTER): sus gastos del presupuesto sin boleta.
- **Revisión**: cada boleta muestra el resultado del cruce con el presupuesto, hay un filtro y un motivo rápido de rechazo «No coincide con el presupuesto».
- `src/utils/presupuestoExcel.js` debe mantenerse igual a `backend/src/utils/presupuestoExcel.js`.
- **Descargar resultado**: planilla con folio, correlativo, estado y diferencia de cada gasto (por número de fila), para dejarlos en las columnas M a P del Excel si se quiere. El navegador no escribe en el Excel del presupuesto.
