---
name: migrate
description: Aplica migraciones SQL en Supabase. Uso: /migrate
user-invocable: true
---

Aplicá una migración SQL en la base de datos Supabase del proyecto.

## Instrucciones

1. Listá los archivos SQL disponibles en `supabase/`:
   - `schema.sql` — schema completo (solo para setup inicial)
   - `rls_comercio_scope.sql` — políticas RLS por comercio
   - `fix_delete_policies.sql` — correcciones de políticas de delete
2. Preguntá al usuario qué migración quiere aplicar si no lo especificó
3. Usá Supabase CLI o el dashboard para aplicar:
   - Con CLI: `npx supabase db push` desde `c:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh`
   - O ejecutar el SQL directamente en el dashboard de Supabase
4. Verificar que no haya errores de conflicto con objetos existentes

## Reglas

- Nunca aplicar `schema.sql` completo si la DB ya tiene datos — puede truncar tablas
- Siempre leer el archivo SQL antes de aplicarlo
- Si hay políticas RLS que ya existen, el error `already exists` es normal — ignorar
- Verificar el `.env` local para obtener la URL del proyecto Supabase

## Output esperado

- Migración aplicada: nombre del archivo
- Errores encontrados (si los hay)
- Estado final: exitoso o con advertencias
