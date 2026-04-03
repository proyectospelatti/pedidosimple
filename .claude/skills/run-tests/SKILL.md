---
name: run-tests
description: Corre los tests E2E con Playwright y reporta los resultados. Uso: /run-tests
user-invocable: true
---

Corré los tests end-to-end del proyecto.

## Instrucciones

1. Asegurate de que el servidor de dev esté corriendo (`npm run dev`) — los tests lo levantan solos si no está
2. Ejecutá `npm run test:e2e` desde `c:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh`
3. Analizá el output:
   - Si hay failures: leer el spec que falló en `tests/e2e/` y diagnosticar la causa
   - Si todos pasan: reportar cantidad de tests y tiempo total

## Tests disponibles

- `admin-navigation.spec.js` — navegación entre tabs del admin
- `full-smoke.spec.js` — flujo completo cliente → pedido
- `menu-edit-guard.spec.js` — guards de edición de menú
- `pedidos-flow.spec.js` — flujo de estados de pedidos
- `seguimiento.spec.js` — vista de seguimiento del cliente

## Para correr un test específico

`npx playwright test tests/e2e/<nombre>.spec.js`

## Output esperado

- Total: X passed / Y failed / Z skipped
- Tiempo de ejecución
- Si hubo failures: archivo, línea y mensaje de error
