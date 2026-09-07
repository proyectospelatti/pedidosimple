# Publicación y adquisición

La landing y /funciones/ se generan con el componente React real durante `npm run build`. La aplicación privada usa app-shell.html; no reemplazarlo por la landing. Los precios visibles se consultan al API público; si no responde, se muestra Consultar en vez de un precio desactualizado.

## Medición preparada

Eventos anónimos en `pedidosimple:acquisition` y en dataLayer cuando existe: registration_cta, demo_product_added, demo_channel_selected, demo_completed, registration_completed y email_verified. No incluyen datos de formularios. Estos eventos requieren un adaptador de analítica configurado para almacenarse; no equivalen todavía a un tablero de conversiones.

Completar la atribución a menú publicado, primer pedido y primer pago con eventos confirmados por servidor, deduplicados por comercio. No contar un clic de pago como contratación.

## Operación externa pendiente

- Conectar Search Console y revisar cobertura, consultas, clics y CTR por página.
- Elegir la herramienta de analítica y configurar su consentimiento según corresponda.
- Establecer la línea base: visitas, registros verificados, comercios activados y pagos.
- Solicitar permiso para publicar testimonios y capturas de clientes reales.
- Producir videos de tareas reales y acordar condiciones de referidos antes de anunciarlos.
- Definir presupuesto y costo máximo por comercio que paga antes de activar anuncios.

Revisar cada mes: búsquedas con intención comercial, tasa de registro verificado, porcentaje que publica un menú y porcentaje que paga. Priorizar páginas por rubro con ejemplos propios. Evitar duplicar artículos cambiando solo el título. No prometer posiciones ni resultados de ventas sin evidencia.
