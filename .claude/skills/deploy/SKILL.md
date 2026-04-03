---
name: deploy
description: Compila y despliega el proyecto a producción. Uso: /deploy
user-invocable: true
---

Compilá y desplegá el Gestor de Pedidos a producción.

## Instrucciones

1. Usá el agente `build-check` para compilar el proyecto:
   - Ejecutar `npm run build` desde `c:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh`
   - Si hay errores de build, corregirlos antes de continuar
2. Una vez que el build sea exitoso, confirmar con el usuario antes de subir
3. Deployar según el método configurado (verificar `.env.example` y configuración de Vite)

## Notas importantes

- Verificar que las variables de entorno de Supabase estén seteadas en el servidor de producción
- El `public/.htaccess` maneja el routing SPA en Apache — incluirlo en el deploy
- El `public/sw-push.js` es el service worker para push notifications — verificar que esté accesible

## Output esperado

- Estado del build: exitoso con tamaños de archivos
- Confirmación del deploy
- URL de producción (si está disponible)
