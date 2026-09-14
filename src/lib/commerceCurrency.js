import { commerceLocation } from './commerceTime.js';

export const COUNTRY_CURRENCIES = {
  AR: { code: 'ARS', symbol: '$', prefix: '$ ', decimals: 0, locale: 'es-AR' },
  BO: { code: 'BOB', symbol: 'Bs', prefix: 'Bs ', decimals: 2, locale: 'es-BO' },
  BR: { code: 'BRL', symbol: 'R$', prefix: 'R$ ', decimals: 2, locale: 'pt-BR' },
  CL: { code: 'CLP', symbol: '$', prefix: '$ ', decimals: 0, locale: 'es-CL' },
  CO: { code: 'COP', symbol: '$', prefix: '$ ', decimals: 0, locale: 'es-CO' },
  CR: { code: 'CRC', symbol: '₡', prefix: '₡ ', decimals: 0, locale: 'es-CR' },
  EC: { code: 'USD', symbol: '$', prefix: '$ ', decimals: 2, locale: 'es-EC' },
  GY: { code: 'GYD', symbol: 'G$', prefix: 'G$ ', decimals: 0, locale: 'en-GY' },
  PY: { code: 'PYG', symbol: '₲', prefix: '₲ ', decimals: 0, locale: 'es-PY' },
  PE: { code: 'PEN', symbol: 'S/', prefix: 'S/ ', decimals: 2, locale: 'es-PE' },
  SR: { code: 'SRD', symbol: 'Sr$', prefix: 'Sr$ ', decimals: 2, locale: 'nl-SR' },
  UY: { code: 'UYU', symbol: '$', prefix: '$ ', decimals: 0, locale: 'es-UY' },
  VE: { code: 'VES', symbol: 'Bs.', prefix: 'Bs. ', decimals: 2, locale: 'es-VE' },
};

export const USD_CURRENCY = { code: 'USD', symbol: 'US$', prefix: 'US$ ', decimals: 2, locale: 'en-US' };

export function commerceCurrency(value = {}) {
  const source = value?.contacto || value || {};
  if (source.moneda === 'USD') return USD_CURRENCY;
  const { pais } = commerceLocation(source);
  return COUNTRY_CURRENCIES[pais] || COUNTRY_CURRENCIES.AR;
}

export function formatCommercePrice(amount, commerce, options = {}) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '—';
  const currency = commerceCurrency(commerce);
  const decimals = options.decimals ?? currency.decimals;
  const formattedNumber = num.toLocaleString(currency.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (options.withoutSymbol) return formattedNumber;
  return `${currency.prefix}${formattedNumber}`;
}
