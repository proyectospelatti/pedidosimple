---
name: build
description: Compila el proyecto para producción con Vite. Detecta y corrige errores automáticamente. Uso: /build
user-invocable: true
---

Compilá el proyecto para producción.

## Instrucciones

Usá el agente `build-check` para:

1. Ejecutar `npm run build` desde `c:/Users/Lucas Pelatti/Desktop/Proyecto`
2. Si hay errores:
   - Analizarlos y corregirlos
   - Volver a ejecutar el build hasta que sea exitoso
3. Si el build es exitoso:
   - Reportar el tamaño de los archivos en `dist/`
   - Indicar que está listo para deploy

## Output esperado

Al terminar, reportar:
- ✓ o ✗ estado del build
- Archivos generados y sus tamaños (si exitoso)
- Errores encontrados y cómo se resolvieron (si hubo)
