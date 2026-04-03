---
name: deploy-landing
description: Despliega la landing page a producción. Uso: /deploy-landing
user-invocable: true
---

Desplegá la landing page del producto.

## Instrucciones

1. Revisá el estado actual de `C:/Users/Lucas Pelatti/Desktop/Pagina`
2. Si tiene build step (Vite, Astro, etc.), compilar primero
3. Confirmar con el usuario el método de deploy antes de ejecutar:
   - **FTP/cPanel**: subir archivos al servidor
   - **Netlify/Vercel**: `netlify deploy --prod` o `vercel --prod`
   - **GitHub Pages**: push a la rama `gh-pages`
4. Verificar que el deploy fue exitoso accediendo a la URL

## Notas

- Si la landing es HTML estático, no necesita build step
- Verificar que los links al sistema de pedidos estén apuntando a la URL correcta de producción
- Confirmar siempre antes de subir — el deploy es irreversible sin rollback manual

## Output esperado

- Método de deploy usado
- URL donde quedó publicada
- Estado: exitoso o con errores
