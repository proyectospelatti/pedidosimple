# Pedidos, cobros y composición del menú

## Cómo configurar un producto

En **Menú**, usá **Editar producto** para cambiar el precio o crear tamaños con precios diferentes. Usá **Composición** para definir qué puede elegir el cliente dentro del producto.

Para vender una hamburguesa con una guarnición y extras, seguí estos pasos.

1. Abrí **Composición**. Llamá al primer grupo “Guarnición” y elegí **Elegir una**.
2. Agregá “Papas” y “Ensalada” como opcionales con precio extra cero. El grupo exige una elección. El cliente puede elegir cualquiera de las dos.
3. Agregá otro grupo llamado “Extras”. Elegí **Opcionales sin límite**. Cargá “Cheddar” con el adicional correspondiente.
4. Usá **Incluida** para una opción que viene marcada y se puede quitar. Elegí **Fija** para una que siempre se incluye. El adicional de una opción incluida se suma al precio desde el inicio.
5. Revisá **Ver menú** desde el celular. Confirmá que puedas seleccionar una sola guarnición y que el adicional se cobre una vez.

## Cambios de comportamiento

- El seguimiento requiere el enlace con token. Un enlace antiguo que solo contiene el número del pedido deja de funcionar. El seguimiento público omite los datos del cliente y las notas internas.
- La disponibilidad pública de Mercado Pago solo indica si se puede utilizar y el motivo. El panel conserva el token si se deja vacío. Los cobros de pedidos con esta integración se habilitan únicamente en ARS.
- El servidor calcula precios de variantes, adicionales, descuentos, cupones y ajustes de pago. Valida las opciones obligatorias, los límites por grupo y las mitades. Conviene revisar productos antiguos que tengan más opciones fijas que el máximo permitido.
- La sincronización conserva operaciones agregadas durante el envío y elimina el descarte automático al superar 250 entradas. El almacenamiento local sigue limitado por el navegador.
- El subproyecto Gestor de mesas calcula el total con la mesa actualizada. El panel principal conserva su propio sistema de mesas.

## Publicación

1. Hacer una copia de seguridad y aplicar primero en una base de pruebas la migración [pedidos_updated_at_ms.mysql.sql](../server/migrations/pedidos_updated_at_ms.mysql.sql). La columna updated_at de pedidos pasa a tener precisión de milisegundos. Las instalaciones nuevas ya incluyen ese cambio en el esquema.
2. Configurar VITE_API_BASE_URL con el origen de la API. Para GitHub Pages se lee de las variables o secretos del repositorio. Configurar APP_BASE_URL en el servidor para las redirecciones y notificaciones de Mercado Pago. GitHub Pages sirve el cliente estático y requiere un servidor Node aparte.
3. Publicar el cliente y servidor coordinadamente. La creación de preferencias ahora exige el token de seguimiento. Incluir los módulos compartidos de src/lib junto con server.
4. Si estuvo publicada la versión que devolvía credenciales, cerrar el acceso a la respuesta afectada, rotar los tokens de los comercios afectados y revisar los movimientos en el proveedor.
5. Con una base de pruebas, verificar altas con cupones, dos ediciones simultáneas y el reintento tras un corte de red. En el entorno de prueba de Mercado Pago verificar aprobación, rechazo anterior recibido tarde y devolución. Comprobar el envío de correo y notificaciones con cuentas de prueba.

## Verificación local

Desde la raíz ejecutar npm ci, npm run build, node --test tests/*.test.js y npm run test:e2e con Chromium de Playwright instalado. En Gestor de mesas ejecutar npm ci, npm run lint y npm run build. Las pruebas de pedidos manuales con API usan datos en memoria y no acreditan la persistencia en MySQL.
