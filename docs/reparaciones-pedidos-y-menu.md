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

## Acceso del equipo

Cada persona entra desde el enlace de su comercio con su propio PIN de ocho dígitos. No necesita correo, usuario ni contraseña.

1. En escritorio abrí **Ajustes**. En celular tocá **Más → Configuración**.
2. En **Mi equipo** escribí el nombre y el apellido. Elegí **Delivery** o **Mozo**. Para mozos se requiere el plan con mesas y el salón activo.
3. Tocá **Generar PIN**. Compartí el enlace y el PIN en privado. Al ocultarlo o salir de esa sección, el PIN ya no se puede consultar.
4. **Renovar PIN** mantiene a la misma persona y sus asignaciones. **Desactivar** bloquea su acceso. Ambas acciones invalidan todas las sesiones de esa persona en el servidor. Para volver a habilitarla usá **Reactivar** y entregale el nuevo código.

El acceso de delivery está en `/{comercio}/delivery` y muestra únicamente las entregas asignadas que están en camino. El acceso de mozos está en `/{comercio}/mozos`. En el ingreso general se elige el rol y se indica también el comercio. Cada sesión dura doce horas como máximo. Se limitan los intentos fallidos por IP en cada proceso del servidor.

### Instalaciones existentes

Antes de publicar el servidor, respaldá la base y aplicá [staff_pins.mysql.sql](../server/migrations/staff_pins.mysql.sql) además de la migración de precisión de pedidos indicada arriba. El esquema de una instalación nueva incluye las dos. Usá HTTPS y verificá que el proxy de confianza reemplace los encabezados de IP recibidos.

El ingreso anterior por contraseña de repartidores y mozos deja de funcionar. Se conservan las tablas anteriores. Los nombres y apellidos no se deducen de las cuentas viejas. Coordiná el cambio fuera del turno, generá un PIN por persona y revisá las entregas ya asignadas. Para una entrega en camino usá **Cambiar delivery** si la asignación apunta a una cuenta anterior. Los PIN requieren conexión con el servidor.

## Pantalla de pedidos y configuración

**Lista** prioriza pedidos nuevos y permite marcar urgencias. **Por etapa** agrupa los pedidos por estado. Se puede buscar por número, teléfono o cliente y filtrar por etapa en ambas vistas. En celular, **Resumen de hoy** muestra los indicadores y el informe. El historial se ordena de más reciente a más antiguo.

Configuración reúne la apertura y cierre, los accesos del equipo, el salón, los datos del local, los horarios, la apariencia, las ventas, las opciones del menú, las demoras y los tickets. Quien ingresa como comercio también ve **Plan y cuenta**.

Para crear un producto, abrí **Menú → Añadir producto → Armar paso a paso**. Elegí un ejemplo, cargá los precios, definí las preguntas y probá una selección antes de guardar. Para editar las opciones de un producto existente usá **Editar producto → Editar composición paso a paso**.

## Si se corta internet

- **Pedido nuevo.** La pantalla espera el número y el token de seguimiento del servidor. La espera del envío tiene un límite de 15 segundos. El registro en el sistema y la aceptación del local son pasos diferentes.
- **Sin respuesta.** El pedido puede haber llegado. Mantené la pestaña abierta y, cuando vuelva la conexión, confirmá de nuevo con los mismos datos. No lo cargues desde otro teléfono ni por otro canal sin consultar antes al local. El reintento recupera el registro existente si el servidor ya lo guardó.
- **Alcance del reintento.** El navegador conserva el identificador y el token asociados al contenido durante un máximo de 24 horas en esa pestaña. Si el almacenamiento de sesión o el resumen SHA-256 no están disponibles, la protección dura hasta recargar la página. Cambiar el pedido puede iniciar otro envío. Después de una confirmación exitosa se puede volver a pedir lo mismo.
- **Pedido ya registrado.** Los cambios de estado con errores de conexión quedan pendientes en el dispositivo. Se reintentan al recuperar conexión y cada 12 segundos mientras el panel esté abierto, conectado y con acceso al servidor. Verificá la sincronización antes de cambiar de dispositivo o borrar datos del navegador. Si otra persona cambió el pedido, revisá la versión actual antes de repetir la operación.
- **Cobro.** Si el pedido se registró pero Mercado Pago no abrió, reintentá el pago desde la confirmación. Revisá su acreditación antes de entregarlo.

## Servicio de mesas

1. Al iniciar el turno, elegí **Mis mesas** o **Todo el salón**. La vista compacta muestra el estado del servicio, el mozo y la sincronización. El filtro por mozo y el resumen del día están disponibles para el encargado. **Mi turno** incluye los cierres de hoy asignados al mozo.
2. Abrí una mesa y agregá productos. En **Comanda · Enviar** revisá la próxima ronda. **Enviar a cocina y sectores** registra solo las unidades nuevas. Cada sector ve sus productos en **Avisos** después de sincronizar. No hay envío automático a impresoras. Las copias impresas llevan el número de ronda.
3. En **Avisos**, marcá listo cada sector. El mozo confirma la entrega en **Servicio y QR**. Si hay un corte, verificá que los demás equipos recibieron la ronda antes de prepararla. Los avisos se actualizan con el panel abierto.
4. Para compartir el consumo, generá el QR de la cuenta y mostralo a los comensales. Cualquier persona con el enlace puede consultar ese consumo y llamar al mozo. Desactivalo si se compartió por error. El cierre lo invalida. Con el permiso del encargado, el cliente puede solicitar productos. El mozo revisa la cantidad y las notas antes de incorporarlos al pedido. El importe definitivo depende de las opciones elegidas.
5. En **Cobrar → Dividir y cobrar**, registrá los importes que efectivamente recibiste. Podés elegir productos, fracciones de su precio, un importe libre o repartir el saldo entre las personas restantes. El registro no procesa una tarjeta ni comprueba transferencias. Esperá la confirmación antes de seguir cobrando. No se puede anular ni mover una cuenta con pagos parciales.
6. Revisá el saldo y ajustá los importes por medio de pago si cargás descuentos o propina. Finalizá una sola vez. Si se interrumpe la sincronización, verificá el historial y los avisos de conflicto antes de volver a operar.

Las cuentas y los comprobantes usan los campos JSON existentes. Actualizá servidor y clientes juntos antes del turno. Un servidor anterior no conserva los campos nuevos. Para las mesas abiertas antes de esta actualización, verificá con cocina qué se preparó, porque las comandas impresas anteriormente no registraban las cantidades enviadas.
