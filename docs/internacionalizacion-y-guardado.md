# Entrega: horarios internacionales y guardado

## Implementado

- País y región en la guía inicial y el perfil: 13 países (Sudamérica y Costa Rica).
- Valores anteriores sin país conservan Buenos Aires. No hay migración masiva ni cambios a las franjas almacenadas.
- Apertura del local, productos y envíos comparten el cálculo de franjas, incluyendo el tramo del día anterior que cruza medianoche.
- WhatsApp de pedidos, contacto y panel de pedidos normaliza teléfonos por país y conserva prefijos internacionales explícitos. No se comprueba que el número tenga una cuenta de WhatsApp.
- Historial de pedidos, indicador de ventas de hoy y fechas del informe de pedidos usan la zona del comercio.
- Guardado diferencia envío pendiente, confirmación remota, fallo con reintento y almacenamiento local. Un fallo no queda oculto por otra operación exitosa. Reintentar usa los valores actuales de los campos fallidos.
- Soporte de monedas y formateo de precios para los 13 países soportados con opción de cobro en USD, coherente en catálogo, variantes, combos, carrito, pedidos, mesas, tickets y reportes.
- Fechas de mesas, comandas, comprobantes de transferencia y reportes de cierre sincronizados con la zona horaria del comercio.
- Pruebas unitarias de horario, persistencia y moneda incluidas en CI, junto con los E2E.

## Pendiente: no considerar internacionalización completa

- Conversión dinámica de tasas de cambio (los precios son fijados por el comercio en su moneda configurada).
- Fechas de reservas avanzadas, suscripciones del SaaS y comprobantes de mozos externos.
- Traducción de la interfaz a otros idiomas (ej. portugués para Brasil).
- Reorganización profunda del editor en paneles progresivos y eliminación de elementos duplicados en navegación.
- Control de versiones para evitar sobrescritura entre dos usuarios. El indicador de guardado no sustituye ese control.

## Verificación

`node --test tests/commerce-time.test.js tests/commerce-save.test.js tests/commerce-currency.test.js`

El reloj predeterminado se compara contra el cálculo previo de Buenos Aires en las 8760 horas de un año. También se verifican límites de apertura/cierre, cambio de semana, regiones, fechas, fallos de red y las monedas de los 13 países soportados más USD.
