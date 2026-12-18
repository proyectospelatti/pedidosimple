import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { mergeMesasChanges } from '../src/lib/mesasConcurrency.js';
const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const source = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
const ast = parse(source, { sourceType: 'module' });
function route(method, path, context) {
  const call = ast.program.body.map(n => n.expression).find(e => e?.callee?.object?.name === 'app' && e.callee.property?.name === method && e.arguments[0]?.value === path);
  assert.ok(call, `route ${method} ${path}`);
  const handler = call.arguments.at(-1);
  return vm.runInNewContext(`(${source.slice(handler.start, handler.end)})`, context);
}
function environment(role = 'comercio') {
  const writes = [];
  return {
    writes, requireActor: async () => ({ role, comercioId: 10 }),
    fail: (_, status, error) => ({ status, error }), ok: (_, data) => ({ status: 200, data }),
    query: async (sql, params) => { writes.push({ sql, params }); return {}; },
    sanitizeUserForResponse: x => x,
  };
}
for (const role of ['comercio', 'delivery', 'mozo']) {
  test(`${role} no puede crear ni promover un superadministrador`, async () => {
    const context = environment(role);
    const response = await route('put', '/api/users', context)({ body: { role: 'superadmin', comercioId: 10 } }, {});
    assert.equal(response.status, 403); assert.equal(context.writes.length, 0);
  });
}
test('no se puede editar un repartidor perteneciente a otro comercio', async () => {
  const context = environment();
  Object.assign(context, {
    mapDeliveryUserModelToDbRow: () => ({ id: 200, comercio_id: 10 }),
    resolveDeliveryUserDbCredentialsForWrite: async row => row,
    queryOne: async sql => sql.includes('SELECT comercio_id') ? { comercio_id: 20 } : null,
  });
  const result = await route('put', '/api/users', context)({ body: { role: 'delivery', comercioId: 10 } }, {});
  assert.equal(result.status, 403); assert.equal(context.writes.length, 0);
});
test('el comercio no puede crear cuentas de repartidor con contraseña', async () => {
  const context = environment();
  Object.assign(context, {
    mapDeliveryUserModelToDbRow: () => ({ id: 200, comercio_id: 10 }),
    resolveDeliveryUserDbCredentialsForWrite: async row => row,
    queryOne: async sql => sql.includes('SELECT comercio_id') ? { comercio_id: 10 } : null,
  });
  const result = await route('put', '/api/users', context)({ body: { role: 'delivery', comercioId: 10 } }, {});
  assert.equal(result.status, 403);
  assert.equal(context.writes.length, 0);
});
for (const role of ['delivery', 'mozo']) {
  test(`${role} no puede usar la sincronización administrativa de pedidos`, async () => {
    const context = environment(role);
    const result = await route('put', '/api/pedidos/:id/upsert', context)({ params: { id: 1 }, body: { comercioId: 10 } }, {});
    assert.equal(result.status, 403); assert.equal(context.writes.length, 0);
  });
}
test('upsert rechaza un pedido de otro comercio antes de escribir y dentro de una transacción', async () => {
  const context = environment();
  let locked = false;
  Object.assign(context, {
    queryOne: async () => ({ id: 10 }), mapComercioDbRowToModel: x => x,
    getSubscriptionSnapshot: () => ({ canReceiveOrders: true }),
    transaction: async work => work(async sql => { assert.match(sql, /FOR UPDATE/); locked = true; return [{ comercio_id: 20 }]; }),
  });
  const result = await route('put', '/api/pedidos/:id/upsert', context)({ params: { id: 500 }, body: { comercioId: 10 } }, {});
  assert.equal(result.status, 403); assert.ok(locked); assert.equal(context.writes.length, 0);
});

test('editar un pedido no puede cambiarlo a otro comercio', async () => {
  const context = environment();
  Object.assign(context, { queryOne: async () => ({ id: 1, comercio_id: 10 }), mapPedidoDbRowToModel: () => ({ id: 1, comercioId: 10 }) });
  const result = await route('patch', '/api/pedidos/:id', context)({ params: { id: 1 }, body: { comercioId: 20 } }, {});
  assert.equal(result.status, 403); assert.equal(context.writes.length, 0);
});
test('guardar, bloquear y desbloquear mesas comparten una transacción serializada', () => {
  for (const [method, path] of [['put', '/api/mesas/:comercioId'], ['post', '/api/mesas/:comercioId/lock'], ['post', '/api/mesas/:comercioId/unlock']]) {
    const handler = route(method, path, {}).toString();
    assert.match(handler, /withMesasStateWrite\(comercioId/);
    assert.doesNotMatch(handler, /await query\(/);
  }
});

test('la ruta de mesas combina dos solicitudes simultáneas y rechaza la misma cuenta', async () => {
  const initial = { mesas: [{ id: 1, estado: 'libre' }, { id: 2, estado: 'libre' }], cuentas: {}, historial: [], objetos: [], plano: {}, sectores: [] };
  let stored = structuredClone(initial), queue = Promise.resolve(), locks = 0;
  const context = environment();
  const execute = async (sql, params) => {
    if (sql.startsWith('SELECT id FROM comercios')) { locks++; return [{ id: 10 }]; }
    if (sql.startsWith('SELECT layout_json')) return [{ layout_json: JSON.stringify(stored), cuentas_json: JSON.stringify(stored.cuentas), historial_json: JSON.stringify(stored.historial) }];
    if (sql.startsWith('INSERT INTO comercio_mesas_state')) { stored = { ...JSON.parse(params[1]), cuentas: JSON.parse(params[2]), historial: JSON.parse(params[3]) }; return {}; }
    throw new Error(`Unexpected SQL ${sql}`);
  };
  Object.assign(context, {
    transaction: work => {
      const result = queue.then(() => work(execute));
      queue = result.catch(() => {});
      return result;
    },
    canAccessMesasComercio: () => true, requireMesasComercioAccess: async () => true,
    normalizeMesasStatePayload: x => x, parseLayoutJson: x => JSON.parse(x), parseJsonSafe: x => JSON.parse(x),
    mergeMesasChanges, mergeMesasLocks: x => x, serializeLayoutJson: x => JSON.stringify(x),
    recordAuditEvent: async () => {}, queryOne: async () => ({ updated_at: new Date() }),
  });
  const helper = ast.program.body.find(n => n.type === 'FunctionDeclaration' && n.id.name === 'withMesasStateWrite');
  context.withMesasStateWrite = vm.runInNewContext(`(${source.slice(helper.start, helper.end)})`, context);
  const save = route('put', '/api/mesas/:comercioId', context);
  const a = structuredClone(initial), b = structuredClone(initial);
  a.cuentas[1] = { items: ['A'] }; a.mesas[0].estado = 'ocupada';
  b.cuentas[2] = { items: ['B'] }; b.mesas[1].estado = 'ocupada';
  const responses = await Promise.all([a, b].map(state => save({ params: { comercioId: 10 }, body: { ...state, _baseState: initial } }, {})));
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
  assert.deepEqual(stored.cuentas, { 1: { items: ['A'] }, 2: { items: ['B'] } });
  assert.equal(locks, 2);
  const stale = structuredClone(initial); stale.cuentas[1] = { items: ['C'] };
  const response = await save({ params: { comercioId: 10 }, body: { ...stale, _baseState: initial } }, {});
  assert.equal(response.status, 409);
  assert.deepEqual(stored.cuentas[1], { items: ['A'] });
});

import * as policy from '../server/lib/orderPolicy.js'
import * as model from '../server/lib/utils.js'
import { commerceCurrency } from '../src/lib/commerceCurrency.js'
import { getItemUnidadesActivas } from '../src/lib/menuPricing.js'

test('la disponibilidad de cobros solo publica estado y motivo', async () => {
  const handler = route('post', '/api/mercadopago', {
    ...environment(), commerceCurrency, mapComercioDbRowToModel: row => row,
    queryOne: async () => ({ contacto: { pais: 'AR' } }),
    fetchMercadoPagoConfig: async () => ({ enabled: true, reason: '', accessToken: 'fixture' }),
  })
  const result = await handler({ body: { action: 'check_config', payload: { comercioId: 10 } } }, {})
  assert.equal(result.data.enabled, true)
  assert.deepEqual(Object.keys(result.data).sort(), ['enabled', 'reason'])
})

test('reintentar un pedido ya registrado no consume el cupón dos veces', async () => {
  const token = 'e'.repeat(36)
  const handler = route('post', '/api/pedidos', {
    ...environment(), normalizeTrackingToken: String, mapComercioDbRowToModel: row => row,
    getSubscriptionSnapshot: () => ({ canReceiveOrders: true }),
    queryOne: async sql => sql.includes('FROM pedidos') ? {
      id: 15, tracking_token: token, notas_internas: 'privado',
    } : { id: 10 },
  })
  const body = { id: 15, comercioId: 10, trackingToken: token, cupon: { codigo: 'UNICO' } }
  const response = await handler({ body }, {})
  assert.equal(response.status, 200)
  assert.equal(response.data.notas_internas, undefined)
  assert.equal((await handler({ body: { ...body, trackingToken: 'otro' } }, {})).status, 409)
})

test('el servidor respeta el descuento de variante, los adicionales y el descuento por efectivo', async () => {
  const declarations = ast.program.body.filter(n => n.type === 'FunctionDeclaration')
    .map(n => source.slice(n.start, n.end)).join('\n')
  const sanitize = vm.runInNewContext(declarations + '\nsanitizePedidoPayloadForPersist', {
    ...model, ...policy, commerceCurrency, getItemUnidadesActivas,
  })
  const commerce = {
    id: 1, contacto: { efectivo: { descuentoPorcentaje: 10 } },
    pagos: [{ id: 1, metodo: 'Efectivo' }], envios: [{ id: 1, tipo: 'Retiro en local' }],
    menu: [{ id: 1, nombre: 'Pizza', descuentoPorcentaje: 20,
      unidades: [{ id: 2, precio: 1000, nombre: 'Grande' }],
      ingredientes: [{ id: 4, nombre: 'Queso', on: false, extra: 100 }],
    }],
  }
  const order = { pago: { id: 1 }, envio: { id: 1 }, items: [
    { itemId: 1, qty: 1, unidad: { id: 2 }, ingredientes: [{ id: 4, nombre: 'Queso' }] },
  ] }
  const result = await sanitize(order, commerce)
  assert.equal(result.total, 810)
  assert.equal(result.pago.descuentoMonto, 90)
  await assert.rejects(sanitize({ ...order, items: [] }, commerce), policy.OrderValidationError)
})

test('una edición concurrente que pierde la actualización condicional devuelve conflicto', async () => {
  const version = new Date('2026-01-01T12:00:00.001Z')
  let attempted = false
  const handler = route('patch', '/api/pedidos/:id', {
    ...environment(), ...model,
    queryOne: async () => ({ id: 5, comercio_id: 10, updated_at: version, tracking_token: 'fixture' }),
    normalizeTrackingToken: token => token, sanitizeExistingPedidoPayloadForPersist: order => order,
    toValidDate: value => value ? new Date(value) : null,
    query: async (sql, values) => {
      assert.match(sql, /WHERE id=\? AND updated_at=\?/)
      assert.equal(values.at(-1), version)
      attempted = true
      return { affectedRows: 0 }
    },
  })
  const response = await handler({ params: { id: 5 }, body: { estado: 'listo', _expectedUpdatedAt: version.toISOString() } }, {})
  assert.ok(attempted)
  assert.equal(response.status, 409)
})

test('el repartidor solo recibe los datos de sus entregas en camino', async () => {
  const actor = { id: 'pin:qa', role: 'delivery', comercioId: 10 }
  const handler = route('get','/api/pedidos',{
    ...environment('delivery'), ...model,
    normalizeTrackingToken: () => '', requireActor: async () => actor,
    isRetiroTipo: tipo => tipo === 'Retiro',
    query: async (sql, params) => {
      assert.match(sql, /comercio_id=\? AND estado='en_camino' AND rechazado=0 AND delivery_user_id=\?/)
      assert.deepEqual([...params], [10, actor.id])
      return ['Delivery','Retiro'].map(tipo => ({
        id: 13, comercio_id: 10, estado: 'en_camino', envio_json: JSON.stringify({ tipo }),
        pago_json: '{"metodo":"Efectivo","referencia":"interna"}',
        tracking_token: 'privado', nota_interna:'privada',
      }))
    },
  })
  const result = await handler({headers:{'x-panel-user':actor.id}}, {})
  assert.equal(result.status,200)
  assert.equal(result.data.length,1)
  assert.equal(result.data[0].deliveryUserId, actor.id)
  assert.equal(result.data[0].trackingToken,undefined)
  assert.equal(result.data[0].notaInterna,undefined)
  assert.equal(result.data[0].pago.referencia,undefined)
})

test('la entrega verifica la persona y el comercio y conserva el pago registrado', async () => {
  const actor = {id:'pin:qa',role:'delivery',comercioId:10}
  let row = {id:13,comercio_id:10,estado:'en_camino',delivery_user_id:'pin:otra',
    envio_json:'{"tipo":"Delivery"}',pago_json:'{"metodo":"Efectivo"}'}
  let writes = 0
  const handler = route('patch','/api/pedidos/:id',{
    ...environment('delivery'), ...model, requireActor: async () => actor,
    isRetiroTipo: tipo => tipo === 'Retiro', normalizeText: text => text.toLowerCase(),
    queryOne:async () => row, query:async (sql, params) => {
      assert.match(sql,/delivery_user_id=\? AND updated_at=\?/)
      assert.equal(params[3],actor.id)
      assert.deepEqual(JSON.parse(params[0]),{metodo:'Efectivo',estado:'cobrado'})
      writes++
      return {affectedRows:1}
    }
  })
  const request = {params:{id:13}, body:{estado:'entregado',total:1,pago:{metodo:'Otro'}}}
  assert.equal((await handler(request,{})).status,403)
  row = {...row,delivery_user_id:actor.id,comercio_id:11}
  assert.equal((await handler(request,{})).status,403)
  row.comercio_id=10
  assert.equal((await handler(request,{})).status,200)
  assert.equal(writes,1)
})

test('el enlace de una mesa solo permite avisos en la cuenta abierta con ese token',async()=>{
  const {guestAction}=await import('../server/lib/tableService.js');
  const token='f'.repeat(32);
  let cuentas={2:{cliente:'Nombre privado',items:[],servicio:{qr:token,solicitudes:[]}}};
  const execute=async(sql,params)=>{
    if(sql.startsWith('SELECT layout_json'))return [{layout_json:{mesas:[{id:2,estado:'ocupada',numero:'B2'}]},cuentas_json:structuredClone(cuentas)}];
    if(sql.startsWith('SELECT * FROM comercios'))return [{nombre:'Restaurante',menu:[]}];
    if(sql.startsWith('UPDATE comercio_mesas_state')){cuentas=JSON.parse(params[0]);return {};}
    throw new Error(sql);
  };
  const handler=route('post','/api/public/mesa/:comercioId/:mesaId',{
    ...environment(),requireMesasComercioAccess:async()=>true,query:execute,
    withMesasStateWrite:(_,work)=>work(execute),parseLayoutJson:x=>x,parseJsonSafe:x=>x,
    mapComercioDbRowToModel:x=>x, guestAction,
  });
  const send=body=>handler({params:{comercioId:10,mesaId:2},body},{set(){}});
  assert.equal((await send({action:'llamar',token:'e'.repeat(32)})).status,404);
  const result=await send({action:'ver',token});
  assert.equal(result.status,200);
  assert.equal(result.data.numero,'B2');
  assert.ok(!JSON.stringify(result.data).includes('Nombre privado'));
  await send({action:'llamar',token});
  assert.equal(cuentas[2].servicio.llamada,true);
  cuentas={};
  assert.equal((await send({action:'ver',token})).status,404);
});
