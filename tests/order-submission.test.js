import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { submitOrder } from '../src/lib/orderSubmission.js'

function setup(send) {
  let id = 10
  return {
    digest: async data => createHash('sha256').update(data).digest('hex'),
    generateId: () => ++id,
    generateToken: () => randomBytes(18).toString('hex'),
    send,
  }
}

test('una respuesta perdida se recupera con el mismo ID y token, incluso si cambia la hora', async () => {
  const saved = new Map()
  const options = setup(async payload => {
    if (saved.has(payload.id)) return {data:saved.get(payload.id)}
    saved.set(payload.id,payload)
    return {error:{status:408}}
  })
  const order = {comercioId:1, total:450}
  assert.equal((await submitOrder(order, options)).ok,false)
  const result = await submitOrder({...order,hora:'12:34',fechaDia:'2026-04-02'},options)
  assert.equal(result.ok,true)
  assert.equal(saved.size,1)
  await submitOrder(order, options)
  assert.equal(saved.size,2)
})

test('no confirma sin un recibo válido y separa carritos distintos', async () => {
  const attempts = []
  const options = setup(async payload => {
    attempts.push(payload)
    return {data:{id:payload.id, trackingToken:'otro'}}
  })
  for (const total of [12,13,12]) assert.equal((await submitOrder({total}, options)).ok,false)
  assert.deepEqual(attempts.map(x=>x.id),[11,12,11])
})

test('dos envíos simultáneos esperan el mismo resultado', async () => {
  let calls = 0
  const options = setup(async payload => {
    calls++
    await new Promise(resolve=>setTimeout(resolve,10))
    return {data:payload}
  })
  const [first,second] = await Promise.all([1,2].map(()=>submitOrder({total:55},options)))
  assert.equal(first.ok,true)
  assert.deepEqual(first,second)
  assert.equal(calls,1)
})

test('un conflicto de identificador libera el intento y conserva el error del servidor', async () => {
  const options = setup(async payload => payload.id === 11 ? {error:{status:409}} : {data:payload})
  assert.equal((await submitOrder({total:56},options)).error.status,409)
  assert.equal((await submitOrder({total:56},options)).payload.id,12)
})

test('recargar en la misma pestaña recupera el intento sin guardar el contenido en el registro de reintentos', async t => {
  const store = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    setItem:(key,value)=>store.set(key,value),
    getItem:key=>store.get(key),
    removeItem:key=>store.delete(key),
  }})
  t.after(()=>{
    if (previous) Object.defineProperty(globalThis,'sessionStorage',previous)
    else delete globalThis.sessionStorage
  })
  const order = {cliente:{nombre:'Cliente privado'},total:61}
  const options = setup(async () => ({error:{status:0}}))
  await submitOrder(order,options)
  assert.equal(store.size,1)
  assert.ok(!JSON.stringify([...store]).includes('Cliente privado'))
  const reloaded = await import('../src/lib/orderSubmission.js?reload')
  const receipt = await reloaded.submitOrder(order,{...options, send:async data => ({data})})
  assert.equal(receipt.payload.id,11)
  assert.equal(store.size,0)
})

test('refrescar horarios y rótulos respeta el intento, cambiar la opción o el envío inicia otro', async () => {
  const ids = []
  const options = setup(async payload => {
    ids.push(payload.id)
    throw new TypeError('Failed to fetch')
  })
  for (const [id, costo, grupoNombre] of [[1,10,'Extras'],[1,10,undefined],[2,10,'Extras'],[2,20,'Extras']]) {
    const order = {
      items:[{ingredientes:[{id, grupoNombre}]}],
      envio:{tipo:'Delivery',costo,abierto:true,hoyHorario:ids.length},
    }
    const result = await submitOrder(order,options)
    assert.equal(result.ok,false)
  }
  assert.deepEqual(ids,[11,11,12,13])
})
