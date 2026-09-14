import { parsePhoneNumberFromString } from 'libphonenumber-js/min';
import { commerceLocation } from './commerceTime.js';

export function whatsappNumber(value, commerce) {
  let raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('00')) raw = '+' + raw.slice(2);
  const country = commerceLocation(commerce).pais;
  let phone = parsePhoneNumberFromString(raw, country);
  // Older saved numbers often already include a country code without '+'.
  if (!raw.startsWith('+') && !phone?.isPossible()) {
    const international = parsePhoneNumberFromString('+' + raw.replace(/\D/g, ''));
    if (international?.isPossible()) phone = international;
  }
  return phone?.isPossible() ? phone.number.slice(1) : '';
}
