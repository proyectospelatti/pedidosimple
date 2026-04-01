---
name: nuevo-pedido
description: Agrega un pedido de prueba al array PEDIDOS_INIT en app.jsx. Uso: /nuevo-pedido [id-comercio] [estado]
user-invocable: true
argument-hint: [id-comercio] [pendiente|preparando|listo|entregado]
---

Agregá un pedido de prueba/ejemplo al array `PEDIDOS_INIT` en `src/app.jsx`.

## Argumentos (opcionales)
$ARGUMENTS

## Instrucciones

Usá el agente `data-editor` para:

1. Parsear los argumentos (ambos opcionales):
   - Primer argumento: ID del comercio. Si no se da, elegir uno al azar de INIT
   - Segundo argumento: estado del pedido. Si no se da, usar `"pendiente"`

2. Leer `PEDIDOS_INIT` para obtener el próximo ID disponible

3. Leer el comercio elegido para:
   - Seleccionar productos reales de su menú (al menos 1, máximo 3)
   - Usar un envío y método de pago habilitado del comercio

4. Generar datos de cliente realistas (nombre argentino + dirección de CABA)

5. Calcular el `total` correctamente: suma de (precio × qty) de cada ítem + costo de envío

6. El campo `hora` debe usar un tiempo reciente: `new Date(Date.now()-N*60000).toISOString()` donde N es entre 2 y 30 minutos

7. Estructura del pedido:
   ```js
   {
     id, comercioId, estado,
     hora: <ISO string reciente>,
     cliente: { nombre, direccion },
     items: [{ nombre, qty, precio, ingredientes: [string] }],
     envio: { tipo, costo },
     pago: { metodo },
     total
   }
   ```

8. Reportar: comercio, cliente, productos pedidos, total y estado.

## Estados válidos
`pendiente`, `preparando`, `listo`, `entregado`
