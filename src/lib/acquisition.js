// Anonymous product events. An analytics adapter can consume these without forms,
// phone numbers, email addresses, order contents or customer identifiers.
export function trackAcquisition(event, properties = {}) {
  if (typeof window === 'undefined') return;
  const detail = { event, ...properties };
  window.dispatchEvent(new CustomEvent('pedidosimple:acquisition', { detail }));
  if (Array.isArray(window.dataLayer)) window.dataLayer.push(detail);
}
