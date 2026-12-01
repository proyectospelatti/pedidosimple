import test from 'node:test';
import assert from 'node:assert/strict';
import { merchantSaveFeedback } from '../src/lib/merchantSaveFeedback.js';
test('sin servidor nunca muestra confirmación remota', () => {
  assert.equal(merchantSaveFeedback({ remoteAvailable: false }).tone, 'local');
  assert.match(merchantSaveFeedback({ state: 'local' }).detail, /No se confirmó/);
});
test('error de guardado ofrece reintentar y no aparenta éxito', () => {
  const feedback = merchantSaveFeedback({ state: 'error', remoteAvailable: false });
  assert.equal(feedback.tone, 'error'); assert.equal(feedback.retry, true);
});
test('pendiente permanece guardando y solo un guardado confirmado se muestra completo', () => {
  assert.equal(merchantSaveFeedback({ dirty: true, state: 'saved' }).tone, 'saving');
  assert.equal(merchantSaveFeedback({ state: 'saving' }).tone, 'saving');
  assert.equal(merchantSaveFeedback({ state: 'saved' }).tone, 'saved');
});
