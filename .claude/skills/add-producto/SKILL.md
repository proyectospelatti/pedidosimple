---
name: add-producto
description: Agrega un producto al menú de un comercio en app.jsx. Uso: /add-producto <id-comercio> "<nombre>" <precio> [categoria]
user-invocable: true
argument-hint: <id-comercio> "<nombre>" <precio> [categoria]
---

Agregá un producto al menú de un comercio existente.

## Argumentos
$ARGUMENTS

## Instrucciones

Usá el agente `data-editor` para:

1. Parsear los argumentos:
   - Primer argumento: ID del comercio (número)
   - Segundo argumento: nombre del producto (puede estar entre comillas)
   - Tercer argumento: precio (número sin $ ni puntos)
   - Cuarto argumento (opcional): categoría — si no se especifica, inferirla del nombre del producto

2. Leer el comercio con ese ID en `INIT` para:
   - Verificar que existe
   - Ver el próximo ID de ítem disponible en su `menu`
   - Ver las categorías ya existentes para mantener consistencia

3. Agregar el producto con esta estructura:
   ```js
   {
     id: <siguiente id>,
     cat: <categoría inferida o dada>,
     nombre: <nombre>,
     precio: <precio como número>,
     on: true,
     descripcion: "<descripción breve y apetitosa>",
     ingredientes: [/* ingredientes relevantes al producto */]
   }
   ```

4. Los ingredientes deben tener `{ id, nombre, on: true, removable: true/false }`:
   - Ingrediente principal → `removable: false`
   - Acompañamientos → `removable: true`

5. Reportar: nombre del comercio, producto agregado, precio y categoría.

## Categorías disponibles
Entradas, Principales, Pizzas, Empanadas, Bebidas, Postres, Otros
