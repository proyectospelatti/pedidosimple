import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRY_CURRENCIES, commerceCurrency, formatCommercePrice } from '../src/lib/commerceCurrency.js';

test('cada uno de los 13 países tiene su moneda oficial definida', () => {
  const codes = Object.keys(COUNTRY_CURRENCIES);
  assert.equal(codes.length, 13);
  assert.equal(COUNTRY_CURRENCIES.AR.code, 'ARS');
  assert.equal(COUNTRY_CURRENCIES.BR.code, 'BRL');
  assert.equal(COUNTRY_CURRENCIES.CL.code, 'CLP');
  assert.equal(COUNTRY_CURRENCIES.CR.code, 'CRC');
  assert.equal(COUNTRY_CURRENCIES.PE.code, 'PEN');
  assert.equal(COUNTRY_CURRENCIES.UY.code, 'UYU');
  assert.equal(COUNTRY_CURRENCIES.PY.code, 'PYG');
  assert.equal(COUNTRY_CURRENCIES.CO.code, 'COP');
  assert.equal(COUNTRY_CURRENCIES.EC.code, 'USD');
});

test('comercios argentinos sin configuración conservan ARS y formato tradicional', () => {
  const currency = commerceCurrency({});
  assert.equal(currency.code, 'ARS');
  assert.equal(currency.prefix, '$ ');
  const formatted = formatCommercePrice(1500, {});
  assert.equal(formatted, '$ 1.500');
});

test('formateo respeta símbolos y decimales propios de cada país', () => {
  // Perú: S/ con 2 decimales
  const peru = { contacto: { pais: 'PE' } };
  assert.equal(commerceCurrency(peru).prefix, 'S/ ');
  assert.ok(formatCommercePrice(25.5, peru).startsWith('S/ '));
  assert.ok(formatCommercePrice(25.5, peru).includes('25'));

  // Paraguay: Guaraníes sin decimales
  const paraguay = { contacto: { pais: 'PY' } };
  assert.equal(commerceCurrency(paraguay).prefix, '₲ ');
  assert.equal(formatCommercePrice(35000, paraguay), '₲ 35.000');

  // Brasil: R$ con 2 decimales
  const brasil = { contacto: { pais: 'BR' } };
  assert.equal(commerceCurrency(brasil).prefix, 'R$ ');

  // Costa Rica: Colones sin decimales
  const costaRica = { contacto: { pais: 'CR' } };
  assert.equal(commerceCurrency(costaRica).prefix, '₡ ');
  assert.equal(formatCommercePrice(5000, costaRica), `₡ ${(5000).toLocaleString('es-CR')}`);

  // Opción USD explícita
  const comercioUsd = { contacto: { pais: 'AR', moneda: 'USD' } };
  assert.equal(commerceCurrency(comercioUsd).code, 'USD');
  assert.equal(formatCommercePrice(10.5, comercioUsd), 'US$ 10.50');
});

test('soporte para formatear sin símbolo cuando se solicita', () => {
  const formatted = formatCommercePrice(1200, { contacto: { pais: 'AR' } }, { withoutSymbol: true });
  assert.equal(formatted, '1.200');
});
