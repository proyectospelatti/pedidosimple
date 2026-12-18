import {useState, useRef, useEffect} from 'react';
import {allocate, balance, cents, paid, pendingItems, remaining, serviceKey, tableStatus} from '../lib/tableService';
import './table-service.css';

export function Sheet({title,close,children}) {
  const ref=useRef(null);
  useEffect(()=>{
    const node=ref.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className="ts" aria-label={title} onKeyDown={e=>e.stopPropagation()} onCancel={close}>
    <header className="ts-row"><h2>{title}</h2><button onClick={close}>Volver</button></header>
    {children}
  </dialog>;
}

export function SplitBill({account,format,methods,save,close,checkout,blocked}) {
  const [mode,change]=useState('Partes iguales');
  const [name,setName]=useState('');
  const [people,setPeople]=useState(Math.max(2,account.servicio?.personas||2));
  const [method,setMethod]=useState('efectivo');
  const [amount,setAmount]=useState('');
  const [selected,setSelected]=useState({});
  const due=balance(account);
  const byItem=mode==='Por producto';
  const parts=Math.max(1,Math.floor(Number(people)||1));
  const value=byItem ? Object.values(selected).reduce((a,b)=>a+b,0) : mode==='Importe' ? cents(amount) : Math.ceil(due/parts);
  const lines=allocate(account,value,byItem?selected:{});
  const payments=account.servicio?.pagos||[];
  return <Sheet title="Dividir y cobrar" close={close}>
    <div className="ts-grid">
      <div>Recibido<b>{format(paid(account)/100)}</b></div>
      <div>Saldo<b>{format(due/100)}</b></div>
    </div>
    {payments.map(p=><section key={p.id}><div className="ts-row"><span>{p.nombre} · {p.metodo}</span><b>{format(p.centavos/100)}</b></div>
      <small>{account.items.filter(i=>p.lineas[i.id]).map(i=>i.nombre).join(' · ')}</small></section>)}
    {due>0 && <form onSubmit={e=>{
      e.preventDefault();
      if (!lines || blocked || !window.confirm('¿Ya recibiste '+format(value/100)+' por '+method+'?')) return;
      save({id:serviceKey(),nombre:name.trim()||'Persona '+(payments.length+1),metodo:method,centavos:value,lineas:lines,hora:new Date().toISOString()});
      setSelected({});setName('');setAmount('');
      if(mode==='Partes iguales') setPeople(Math.max(1,parts-1));
    }}>
      <div className="ts-row">{['Partes iguales','Por producto','Importe'].map(m=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>change(m)}>{m}</button>)}</div>
      <label>Nombre<input value={name} maxLength={100} placeholder={'Persona '+(payments.length+1)} onChange={e=>setName(e.target.value)}/></label>
      {mode==='Partes iguales' && <label>Personas que faltan pagar<input type="number" min="1" max="999" required value={people} onChange={e=>setPeople(e.target.value)}/></label>}
      {mode==='Importe' && <label>Importe recibido<input required type="number" min="0.01" step="0.01" max={due/100} value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
      {byItem && account.items.map(i=>{
        const max=remaining(account,i);
        const set=val=>setSelected({...selected,[i.id]:val});
        return max>0 && <div key={i.id}><label>{i.qty} × {i.nombre} · quedan {format(max/100)}
          <input aria-label={'Importe de '+i.nombre} type="number" min="0" max={max/100} step="0.01" value={selected[i.id]?selected[i.id]/100:''} onChange={e=>set(cents(e.target.value))}/></label>
          <div className="ts-row"><button type="button" onClick={()=>set(max)}>Todo</button><button type="button" onClick={()=>set(Math.ceil(max/2))}>Mitad</button><button type="button" onClick={()=>set(0)}>Quitar</button></div>
        </div>;
      })}
      <label>Medio de pago<select value={method} onChange={e=>setMethod(e.target.value)}>{methods.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
      <small>Los importes libres se aplican primero a los productos más antiguos.</small>
      <button disabled={!lines||blocked} className="ts-main">Registrar {format(value/100)}</button>
    </form>}
    {blocked && <p role="alert">Esperá a que se sincronicen los cambios antes de cobrar.</p>}
    <button disabled={blocked} onClick={checkout}>{due?'Cobrar saldo y cerrar':'Finalizar mesa'}</button>
  </Sheet>;
}

function GuestCode({url}) {
  const [image,setImage]=useState('');
  useEffect(()=>{
    let live=true;
    import('qrcode').then(({default:qr})=>qr.toDataURL(url,{width:320})).then(src=>{if(live)setImage(src);}).catch(()=>setImage(''));
    return ()=>{live=false;};
  },[url]);
  return <>{image && <img width="230" style={{maxWidth:'100%',margin:'auto'}} alt="QR de esta cuenta" src={image}/>}
    <a href={url} target="_blank" rel="noreferrer">Ver como cliente</a></>;
}

export function TableDetail({account,number,close,update,send,print,accept,blocked,shop,table,canManage,sectorName}) {
  const s=account.servicio||{};
  const pending=pendingItems(account);
  const [sector,setSector]=useState('todos');
  const rounds=s.rondas||[];
  const sectors=[...new Set(rounds.flatMap(r=>r.items.map(i=>i.sector)))];
  const changeRound=(id,patch)=>update({rondas:rounds.map(r=>r.id===id?{...r,...patch}:r)});
  const dismiss=req=>update({solicitudes:s.solicitudes.filter(x=>x.id!==req.id)});
  return <Sheet title={'Mesa '+number+' · Servicio'} close={close}>
    {blocked && <p role="alert">Cambios pendientes. Verificá la sincronización antes de imprimir o compartir el QR.</p>}
    {s.llamada && <button onClick={()=>update({llamada:false})}>Marcar llamada atendida</button>}
    {s.solicitudes?.map(req=><section key={req.id}><b>Pedido QR · {req.cantidad} × {req.nombre}</b><p>{req.nota}</p>
      <div className="ts-row"><button className="ts-main" onClick={()=>accept(req)}>Revisar y agregar</button>
      <button onClick={()=>dismiss(req)}>Descartar</button></div></section>)}
    <section>
      <h3>{pending.length?'Próxima ronda':'Sin productos nuevos'}</h3>
      {pending.map(i=><div key={i.id}>{i.qty} × {i.nombre} · {sectorName(i.sector)}</div>)}
      {pending.length>0 && <button className="ts-main" onClick={send}>Enviar a cocina y sectores</button>}
    </section>
    {sectors.length>1 && <label>Sector<select value={sector} onChange={e=>setSector(e.target.value)}>
      <option value="todos">Todos</option>{sectors.map(id=><option key={id} value={id}>{sectorName(id)}</option>)}</select></label>}
    {rounds.map((r,index)=>{
      const groups=[...new Set(r.items.map(i=>i.sector))];
      if(sector!=='todos'&&!groups.includes(sector))return null;
      return <section key={r.id}>
        <h3>Ronda {index+1} · {new Date(r.hora).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}</h3>
        {groups.filter(g=>sector==='todos'||g===sector).map(g=><div key={g}>
          <b>{sectorName(g)}</b>
          {r.items.filter(i=>i.sector===g).map(i=><div key={i.id}>{i.qty} × {i.nombre} {i.unidad?.nombre} {i.observacion}
            <div>{i.ingredientes?.map(x=>x.nombre).join(' · ')} {i.ingredientesQuitados?.map(x=>'Sin '+x.nombre).join(' · ')}</div></div>)}
          {!r.entregada && <button disabled={r.listos.includes(g)} onClick={()=>changeRound(r.id,{listos:[...r.listos,g]})}>{r.listos.includes(g)?'Listo':'Marcar listo'}</button>}
        </div>)}
        {r.entregada?<b>Entregada</b>:groups.every(g=>r.listos.includes(g))&&<button className="ts-main" onClick={()=>changeRound(r.id,{entregada:true})}>Marcar entregada</button>}
        <button disabled={blocked} onClick={()=>print(r,index+1,sector)}>Imprimir copia</button>
      </section>;
    }).reverse()}
    <section>
      <label>Comensales<input type="number" min="1" max="999" defaultValue={s.personas||1} onBlur={e=>update({personas:Math.min(999,Math.max(1,Math.floor(Number(e.target.value)||1)))})}/></label>
      <h3>QR de la cuenta</h3><small>Se vence al cerrar la mesa. Compartilo solo con estos clientes.</small>
      {!s.qr?<button disabled={blocked} onClick={()=>update({qr:serviceKey()})}>Generar QR</button>:<>
        {!blocked && <GuestCode url={location.origin+'/mesas#mesa='+shop+'-'+table+'-'+s.qr}/>}
        {canManage && <label><input type="checkbox" checked={!!s.pedidos} onChange={e=>update({pedidos:e.target.checked})}/> Permitir solicitudes de productos</label>}
        <button onClick={()=>update({qr:'',pedidos:false})}>Desactivar QR</button>
      </>}
    </section>
  </Sheet>;
}
