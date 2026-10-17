export function merchantSaveFeedback({ state, dirty = false, remoteAvailable = true }) {
  if (dirty || state === 'saving') return { tone: 'saving', label: 'Guardando…', detail: 'Esperá la confirmación antes de cerrar la aplicación.', retry: false };
  if (state === 'error') return { tone: 'error', label: 'No se pudo guardar · Reintentar', detail: 'Los cambios siguen en este dispositivo, pero no se confirmó el guardado en el servidor.', retry: true };
  if (state === 'local' || !remoteAvailable) return { tone: 'local', label: 'Guardado en este dispositivo', detail: 'No se confirmó una copia en el servidor. No borres los datos de este navegador.', retry: false };
  return { tone: 'saved', label: 'Guardado automáticamente', detail: 'No hay cambios pendientes de guardar.', retry: false };
}
