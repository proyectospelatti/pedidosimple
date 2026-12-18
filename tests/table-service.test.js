import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,balance,pendingItems,sendRound,tableStatus} from '../src/lib/tableService.js'
import {normalizeService,guestAction,checkPayments} from '../server/lib/tableService.js'

const items=[{id:1,nombre:'Agua',precio:100,qty:2,sector:'barra'},{id:2,nombre:'Pizza',precio:300.01,qty:1,sector:'cocina'}]
const token='a'.repeat(32)
test('cada ronda contiene solo unidades nuevas y conserva la entrega anterior',()=>{
  const first=sendRound({items},'one','12:01','Ana')
  assert.equal(sendRound(first,'dup','12:02','Ana'),first)
  const next=sendRound({...first,items:first.items.map(i=>i.id===1?{...i,qty:3}:i)},'two','12:03','Ana')
  assert.deepEqual(next.servicio.rondas.map(r=>r.items.map(i=>i.qty)),[[2,1],[1]])
  assert.equal(pendingItems(next).length,0)
  next.servicio.rondas[1].listos.push('barra')
  assert.equal(tableStatus(next),'Pedido listo')
})
test('mitades y pagos combinados respetan los centavos y no se puede borrar un pago',()=>{
  const payment={centavos:15001,metodo:'tarjeta',lineas:allocate({items},15001,{2:15001}),id:token}
  const cuenta={items,...normalizeService({pagos:[payment]},items,i=>i)}
  assert.equal(balance(cuenta),35000)
  assert.deepEqual(allocate(cuenta,35000),{1:20000,2:15000})
  assert.equal(allocate(cuenta,15001,{2:15001}),null)
  assert.throws(()=>normalizeService({pagos:[payment,payment]},items,i=>i),{status:409})
  assert.throws(()=>checkPayments({cuentas:{1:cuenta}},{cuentas:{1:{items}},historial:[]}),{status:409})
})
test('el QR requiere token y permiso, oculta datos y no puede agregar cargos',()=>{
  const account={items,cliente:'Privado',...normalizeService({qr:token},items,i=>i)}
  const request={action:'pedir',producto:1,precio:0,cantidad:2,id:'b'.repeat(32),token}
  assert.equal(guestAction(account,{action:'ver',token:'c'.repeat(32)},items),null)
  assert.equal(guestAction(account,request,items),null)
  account.servicio.pedidos=true
  const view=guestAction(account,request,items)
  guestAction(account,request,items)
  assert.equal(view.saldo,500.01)
  assert.equal(view.cliente,undefined)
  assert.equal(account.servicio.solicitudes.length,1)
  assert.equal(account.servicio.solicitudes[0].precio,undefined)
  assert.equal(guestAction(account,{action:'cuenta',token},items).pideCuenta,true)
  assert.equal(guestAction(undefined,request,items),null)
})
