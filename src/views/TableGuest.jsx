import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/httpBackendClient';
import { serviceKey } from '../lib/tableService';
import './table-service.css';

export default function TableGuest({session}) {
  const [,shop,table,token] = session;
  const [data,setData] = useState(null);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const request = useRef(null);
  const attempt = useRef(null);
  async function run(action, extra={}) {
    if (request.current) return;
    request.current = true;
    setBusy(true);
    const result = await apiRequest('/api/public/mesa/'+shop+'/'+table,{method:'POST',body:{action,token,...extra}});
    request.current = false;
    setBusy(false);
    if (result.error || !result.data) {
      if (result.error?.status===404) setData(null);
      setError(result.error?.message || 'No se pudo confirmar. Consultá al mozo.');
      return;
    }
    setError('');
    setData(result.data);
    if (action!=='ver') {
      attempt.current = null;
      setMessage(action==='pedir'?'Solicitud recibida. El mozo confirmará los productos antes de sumarlos.':'Aviso recibido por el salón.');
    }
  }
  useEffect(()=>{
    run('ver');
    const timer = setInterval(()=>{ if (!document.hidden) run('ver'); },20000);
    return ()=>clearInterval(timer);
  },[]);
  const price = n => Number(n).toLocaleString('es-AR',{maximumFractionDigits:2});
  return <main className="ts ts-guest">
    <small>PedidoSimple · Salón</small>
    {error && <p role="alert">{error}</p>}
    {!data ? <button disabled={busy} onClick={()=>run('ver')}>{busy?'Consultando…':'Reintentar'}</button> : <>
      <h1>{data.comercio} · Mesa {data.numero}</h1>
      <section><h2>Tu consumo</h2>
        {data.items.map((i,k)=><div key={k} className="ts-row"><span>{i.qty} × {i.nombre}</span><b>{price(i.precio*i.qty)}</b></div>)}
        <h3>Saldo pendiente · {price(data.saldo)}</h3>
        <div className="ts-row">
          <button disabled={busy||data.llamada} onClick={()=>run('llamar')}>{data.llamada?'Mozo avisado':'Llamar al mozo'}</button>
          <button disabled={busy||data.pideCuenta} onClick={()=>run('cuenta')}>{data.pideCuenta?'Cuenta solicitada':'Pedir cuenta'}</button>
        </div>
      </section>
      <p role="status">{message}</p>
      {data.pedidos && data.menu.length>0 && <form onSubmit={e=>{
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        const key = JSON.stringify(f);
        if (attempt.current?.key!==key) attempt.current={key,id:serviceKey()};
        run('pedir',{...f,cantidad:Number(f.cantidad),id:attempt.current.id});
      }}>
        <h2>Solicitar un producto</h2>
        <label>Producto<select name="producto">{data.menu.map(i=><option key={i.id} value={i.id}>{i.nombre}</option>)}</select></label>
        <label>Cantidad<input name="cantidad" type="number" required min="1" max="20" defaultValue="1"/></label>
        <label>Preferencias<input name="nota" maxLength={180} placeholder="Ej. sin cebolla"/></label>
        <button disabled={busy} className="ts-main">Enviar al mozo</button>
      </form>}
      <section><h2>Menú · precios de referencia</h2>
        {data.menu.map(i=><div className="ts-row" key={i.id}><span>{i.nombre}</span><b>{price(i.precio)}</b></div>)}
      </section>
    </>}
  </main>;
}
