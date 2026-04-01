---
name: add-comercio
description: Agrega un nuevo comercio al array INIT en app.jsx. Uso: /add-comercio <nombre del comercio>
user-invocable: true
argument-hint: <nombre del comercio>
---

Agregá un nuevo comercio al proyecto de delivery admin.

## Nombre del nuevo comercio
$ARGUMENTS

## Instrucciones

Usá el agente `data-editor` para:

1. Leer el array `INIT` y `USERS` en `src/app.jsx` para saber el próximo ID disponible
2. Crear el nuevo comercio con esta estructura completa:
   - `id`: siguiente número disponible
   - `nombre`: el nombre dado en los argumentos
   - `siglas`: 2 letras iniciales en mayúscula (ej: "La Pizzería" → "LP")
   - `slug`: nombre en lowercase sin tildes, espacios reemplazados por guiones
   - `color` y `textColor`: elegir de `PALETA` sin repetir colores ya usados
   - `activo`: true
   - `descripcion`: una descripción breve y creativa acorde al nombre
   - `contacto`: `{ instagram: "", telefono: "", horarios: [] }`
   - `menu`: al menos 3 productos de ejemplo relevantes al tipo de comercio, con ingredientes
   - `envios`: `[{id:1, tipo:"Delivery propio", costo:500, on:true}, {id:2, tipo:"Retiro en local", costo:0, on:true}]`
   - `pagos`: `[{id:1, metodo:"Efectivo", on:true}, {id:2, metodo:"Mercado Pago", on:true}]`

3. Agregar también un usuario en `USERS`:
   - `id`: mismo id que el comercio
   - `role`: "comercio"
   - `usuario`: primera palabra del nombre en lowercase sin tildes (ej: "pizzería" → "pizzeria")
   - `password`: usuario + "123"
   - `nombre`: el nombre completo del comercio

4. Reportar al usuario el nuevo comercio creado, sus credenciales de login y los productos de ejemplo generados.
