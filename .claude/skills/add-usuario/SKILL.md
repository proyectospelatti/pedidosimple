---
name: add-usuario
description: Agrega un nuevo usuario de login a la app. Uso: /add-usuario <usuario> <contraseña> <nombre> [rol]
user-invocable: true
argument-hint: <usuario> <contraseña> "<nombre completo>" [comercio|superadmin]
---

Agregá un nuevo usuario al array `USERS` en `src/app.jsx`.

## Argumentos
$ARGUMENTS

## Instrucciones

Usá el agente `data-editor` para:

1. Parsear los argumentos:
   - Primer argumento: nombre de usuario (sin espacios)
   - Segundo argumento: contraseña
   - Tercer argumento: nombre para mostrar (puede estar entre comillas)
   - Cuarto argumento (opcional): rol — `"comercio"` o `"superadmin"`. Default: `"comercio"`

2. Leer el array `USERS` en `src/app.jsx` para verificar:
   - Que el `usuario` no esté ya en uso
   - El próximo ID disponible (para rol `comercio`, el id debe coincidir con un comercio en INIT o ser uno nuevo)

3. Para rol `comercio`:
   - Si el usuario no corresponde a un comercio existente, crear también un comercio mínimo en INIT con ese ID y el nombre dado
   - Mínimo: `{ id, nombre, siglas, slug, color, textColor, activo:true, descripcion:"", contacto:{}, menu:[], envios:[], pagos:[] }`

4. Para rol `superadmin`:
   - `id`: string único (ej: "sa2")
   - No necesita comercio asociado

5. Agregar el usuario y reportar las credenciales finales.

## Estructura de usuario
```js
{ id, role: "comercio"|"superadmin", usuario, password, nombre }
```
