import { useState, useEffect, useRef } from "react";

// ─── DATA ─────────────────────────────────────────────
const USERS = [
  { id:"sa", role:"superadmin", usuario:"admin",    password:"admin123",    nombre:"Super Admin" },
  { id:1,    role:"comercio",   usuario:"parrilla", password:"parrilla123", nombre:"La Parrilla del Sur" },
  { id:2,    role:"comercio",   usuario:"pizzeria", password:"pizza123",    nombre:"Pizzería Napolitana" },
];

const INIT = [
  { id:1, nombre:"La Parrilla del Sur", siglas:"PS", slug:"parrilla-del-sur", color:"#E6F1FB", textColor:"#0C447C", activo:true,
    descripcion:"Parrilla tradicional argentina con cortes premium.",
    contacto:{instagram:"laparrilladelsur", telefono:"11 4523-8899", horarios:[{dia:"Lunes a viernes",hora:"12:00 – 23:00"},{dia:"Sábados",hora:"12:00 – 00:00"},{dia:"Domingos",hora:"13:00 – 22:00"}]},
    menu:[
      {id:1,cat:"Entradas",nombre:"Empanadas x6",precio:2800,on:true,descripcion:"Rellenas de carne cortada a cuchillo.",ingredientes:[{id:1,nombre:"Carne picada",on:true,removable:true},{id:2,nombre:"Cebolla",on:true,removable:true},{id:3,nombre:"Huevo duro",on:true,removable:true},{id:4,nombre:"Aceitunas",on:true,removable:false}]},
      {id:2,cat:"Principales",nombre:"Bife de chorizo",precio:7500,on:true,descripcion:"400g de bife jugoso a las brasas.",ingredientes:[{id:1,nombre:"Bife de chorizo",on:true,removable:false},{id:2,nombre:"Chimichurri",on:true,removable:true},{id:3,nombre:"Papas fritas",on:true,removable:true},{id:4,nombre:"Ensalada mixta",on:true,removable:true}]},
      {id:3,cat:"Principales",nombre:"Pollo a la parrilla",precio:4800,on:true,descripcion:"Medio pollo con hierbas y limón.",ingredientes:[{id:1,nombre:"Pollo",on:true,removable:false},{id:2,nombre:"Limón",on:true,removable:true},{id:3,nombre:"Papas fritas",on:true,removable:true}]},
      {id:4,cat:"Bebidas",nombre:"Coca-Cola",precio:900,on:true,descripcion:"Lata 354ml.",ingredientes:[]},
    ],
    envios:[{id:1,tipo:"Delivery propio",costo:500,on:true},{id:2,tipo:"Retiro en local",costo:0,on:true}],
    pagos:[{id:1,metodo:"Efectivo",on:true},{id:2,metodo:"Tarjeta de crédito",on:true},{id:3,metodo:"Mercado Pago",on:false}],
  },
  { id:2, nombre:"Pizzería Napolitana", siglas:"PN", slug:"pizzeria-napolitana", color:"#E1F5EE", textColor:"#085041", activo:true,
    descripcion:"Pizzas artesanales con masa madre e ingredientes importados.",
    contacto:{instagram:"pizzerianapolitana", telefono:"11 3087-4421", horarios:[{dia:"Martes a domingo",hora:"18:00 – 00:00"},{dia:"Lunes",hora:"Cerrado"}]},
    menu:[
      {id:1,cat:"Pizzas",nombre:"Mozzarella",precio:5200,on:true,descripcion:"Clásica con salsa casera.",ingredientes:[{id:1,nombre:"Salsa de tomate",on:true,removable:false},{id:2,nombre:"Mozzarella",on:true,removable:false},{id:3,nombre:"Orégano",on:true,removable:true}]},
      {id:2,cat:"Pizzas",nombre:"Napolitana",precio:5800,on:true,descripcion:"Con tomate fresco y ajo confitado.",ingredientes:[{id:1,nombre:"Salsa de tomate",on:true,removable:false},{id:2,nombre:"Mozzarella",on:true,removable:false},{id:3,nombre:"Tomate en rodajas",on:true,removable:true},{id:4,nombre:"Ajo",on:true,removable:true}]},
      {id:3,cat:"Empanadas",nombre:"Empanada de jamón",precio:650,on:false,descripcion:"Con jamón cocido y queso.",ingredientes:[{id:1,nombre:"Jamón",on:true,removable:false},{id:2,nombre:"Queso",on:true,removable:true}]},
    ],
    envios:[{id:1,tipo:"Delivery propio",costo:400,on:true},{id:2,tipo:"PedidosYa",costo:0,on:true}],
    pagos:[{id:1,metodo:"Efectivo",on:true},{id:2,metodo:"Débito",on:true},{id:3,metodo:"Mercado Pago",on:true}],
  },
];

// Pedidos de ejemplo
const PEDIDOS_INIT = [
  { id:1, comercioId:1, estado:"pendiente", hora: new Date(Date.now()-8*60000).toISOString(),
    cliente:{nombre:"María García", direccion:"Av. Corrientes 1234, CABA"},
    items:[{nombre:"Bife de chorizo",qty:1,precio:7500,ingredientes:["Bife de chorizo","Chimichurri","Papas fritas"]},{nombre:"Coca-Cola",qty:2,precio:900,ingredientes:[]}],
    envio:{tipo:"Delivery propio",costo:500}, pago:{metodo:"Mercado Pago"}, total:9800 },
  { id:2, comercioId:1, estado:"preparando", hora: new Date(Date.now()-22*60000).toISOString(),
    cliente:{nombre:"Carlos Pérez", direccion:"Retiro en local"},
    items:[{nombre:"Empanadas x6",qty:2,precio:2800,ingredientes:["Carne picada","Cebolla","Aceitunas"]}],
    envio:{tipo:"Retiro en local",costo:0}, pago:{metodo:"Efectivo"}, total:5600 },
  { id:3, comercioId:2, estado:"pendiente", hora: new Date(Date.now()-3*60000).toISOString(),
    cliente:{nombre:"Laura Martínez", direccion:"Av. Santa Fe 890, CABA"},
    items:[{nombre:"Napolitana",qty:1,precio:5800,ingredientes:["Salsa de tomate","Mozzarella","Tomate en rodajas"]},{nombre:"Mozzarella",qty:1,precio:5200,ingredientes:["Salsa de tomate","Mozzarella"]}],
    envio:{tipo:"Delivery propio",costo:400}, pago:{metodo:"Débito"}, total:11400 },
];

const PALETA=[{color:"#E6F1FB",text:"#0C447C"},{color:"#E1F5EE",text:"#085041"},{color:"#EEEDFE",text:"#3C3489"},{color:"#FAEEDA",text:"#633806"},{color:"#FAECE7",text:"#712B13"},{color:"#FBEAF0",text:"#72243E"}];
const CATS=["Entradas","Principales","Pizzas","Empanadas","Bebidas","Postres","Otros"];
const ENVIOS_OPT=["Delivery propio","Retiro en local","PedidosYa","Rappi","iFood"];
const PAGOS_OPT=["Efectivo","Tarjeta de crédito","Débito","Mercado Pago","Transferencia","Naranja X"];

const ESTADOS = [
  { id:"pendiente",   label:"Pendiente",    color:"amber",  next:"preparando", nextLabel:"Tomar pedido" },
  { id:"preparando",  label:"Preparando",   color:"blue",   next:"listo",      nextLabel:"Marcar listo" },
  { id:"listo",       label:"Listo",        color:"green",  next:"entregado",  nextLabel:"Entregar" },
  { id:"entregado",   label:"Entregado",    color:"gray",   next:null,         nextLabel:null },
];

// ─── HORARIO UTILS ─────────────────────────────────────
function parseHorario(s){if(!s)return null;const l=s.toLowerCase().trim();if(l==="cerrado"||l==="closed")return null;const m=s.match(/(\d{1,2}):(\d{2})\s*[–\-]\s*(\d{1,2}):(\d{2})/);if(!m)return null;return{open:+m[1]*60+ +m[2],close:+m[3]*60+ +m[4]};}
const DIAS_ES=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const DIAS_RANGO={"lunes a viernes":[1,2,3,4,5],"lunes a sábado":[1,2,3,4,5,6],"lunes a domingo":[0,1,2,3,4,5,6],"martes a domingo":[2,3,4,5,6,0],"martes a sábado":[2,3,4,5,6],"sábados y domingos":[6,0],"fines de semana":[6,0]};
function getHorarioHoy(hs){if(!hs?.length)return null;const dow=new Date().getDay(),dh=DIAS_ES[dow];for(const h of hs){const dl=h.dia.toLowerCase().trim();if(dl===dh)return{franja:h,parsed:parseHorario(h.hora)};if(DIAS_RANGO[dl]?.includes(dow))return{franja:h,parsed:parseHorario(h.hora)};if(dl.includes(dh))return{franja:h,parsed:parseHorario(h.hora)};}return null;}
function isAbierto(hs){const hoy=getHorarioHoy(hs);if(!hoy?.parsed)return false;const now=new Date(),mins=now.getHours()*60+now.getMinutes(),{open,close}=hoy.parsed;return close<open?mins>=open||mins<close:mins>=open&&mins<close;}
function timeAgo(iso){const diff=Math.floor((Date.now()-new Date(iso))/1000);if(diff<60)return`hace ${diff}s`;if(diff<3600)return`hace ${Math.floor(diff/60)}min`;return`hace ${Math.floor(diff/3600)}h`;}

// ─── DESIGN TOKENS ─────────────────────────────────────
const R={sm:"8px",md:"10px",lg:"14px",xl:"18px"};
const S={card:{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:R.lg,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}};

// ─── ATOMS ─────────────────────────────────────────────
function Toggle({val,onChange,size=22}){return <div onClick={()=>onChange(!val)} style={{cursor:"pointer",width:size*1.9,height:size,borderRadius:99,background:val?"#1D9E75":"var(--color-border-secondary)",position:"relative",transition:"background .2s",flexShrink:0}}><div style={{position:"absolute",top:size*.13,left:val?size*.9:size*.13,width:size*.72,height:size*.72,borderRadius:99,background:"#fff",transition:"left .2s"}}/></div>;}

function Chip({c="gray",small,children}){
  const m={green:{bg:"#EAF3DE",fg:"#27500A"},red:{bg:"#FCEBEB",fg:"#791F1F"},blue:{bg:"#E6F1FB",fg:"#0C447C"},gray:{bg:"var(--color-background-secondary)",fg:"var(--color-text-secondary)"},amber:{bg:"#FAEEDA",fg:"#633806"},purple:{bg:"#EEEDFE",fg:"#3C3489"},teal:{bg:"#E1F5EE",fg:"#085041"}};
  const s=m[c]||m.gray;
  return <span style={{fontSize:small?10:11,fontWeight:500,padding:small?"2px 7px":"3px 10px",borderRadius:99,background:s.bg,color:s.fg,whiteSpace:"nowrap",lineHeight:1.4}}>{children}</span>;
}

function Dot({color}){return <span style={{display:"inline-block",width:7,height:7,borderRadius:99,background:color,flexShrink:0}}/>;}
function Avatar({siglas,color,textColor,size=40}){return <div style={{width:size,height:size,borderRadius:size*.28,background:color,color:textColor,display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*.28,fontWeight:500,flexShrink:0,letterSpacing:.5,boxShadow:"0 2px 8px rgba(0,0,0,0.1)"}}>{siglas}</div>;}
function Divider({m}){return <div style={{height:"0.5px",background:"var(--color-border-tertiary)",margin:m||0}}/>;}
function Checkbox({checked,onChange,label,muted,disabled}){return <label style={{display:"flex",alignItems:"center",gap:9,cursor:disabled?"default":"pointer",userSelect:"none",opacity:disabled?.5:1,padding:"7px 0"}}><div onClick={disabled?undefined:onChange} style={{width:18,height:18,borderRadius:5,border:`1.5px solid ${checked?"#1D9E75":"var(--color-border-secondary)"}`,background:checked?"#1D9E75":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>{checked&&<svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}</div><span style={{fontSize:14,color:muted?"var(--color-text-tertiary)":"var(--color-text-primary)",textDecoration:muted?"line-through":"none",lineHeight:1.4}}>{label}</span></label>;}
function IconBtn({onClick,children,danger,title}){return <button title={title} onClick={onClick} style={{background:"none",border:"none",cursor:"pointer",padding:"4px 6px",borderRadius:R.sm,color:danger?"var(--color-text-danger)":"var(--color-text-secondary)",fontSize:13,lineHeight:1}}>{children}</button>;}
function Btn({onClick,children,small,danger,ghost,primary,full,disabled}){
  const base={cursor:disabled?"not-allowed":"pointer",borderRadius:R.md,fontSize:small?12:14,transition:"opacity .15s",opacity:disabled?.45:1,lineHeight:1.4};
  if(ghost)return <button onClick={disabled?undefined:onClick} style={{...base,background:"none",border:"none",padding:small?"3px 8px":"5px 10px",color:danger?"var(--color-text-danger)":"var(--color-text-secondary)"}}>{children}</button>;
  if(primary)return <button onClick={disabled?undefined:onClick} style={{...base,background:"var(--color-text-primary)",color:"var(--color-background-primary)",border:"none",padding:small?"6px 14px":"10px 20px",width:full?"100%":undefined,boxSizing:"border-box",fontWeight:500}}>{children}</button>;
  return <button onClick={disabled?undefined:onClick} style={{...base,background:"transparent",color:danger?"var(--color-text-danger)":"var(--color-text-primary)",border:"0.5px solid var(--color-border-secondary)",padding:small?"4px 11px":"8px 16px",width:full?"100%":undefined,boxSizing:"border-box"}}>{children}</button>;
}
function Field({label,hint,children}){return <div><div style={{display:"flex",justifyContent:"space-between",marginBottom:6,alignItems:"baseline"}}><span style={{fontSize:12,fontWeight:500,color:"var(--color-text-secondary)"}}>{label}</span>{hint&&<span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>{hint}</span>}</div>{children}</div>;}

// ─── MODAL ─────────────────────────────────────────────
function Modal({title,onClose,children,size}){return <div style={{position:"fixed",inset:0,zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,.4)",backdropFilter:"blur(4px)"}}><div style={{background:"var(--color-background-primary)",borderRadius:20,border:"0.5px solid var(--color-border-secondary)",width:"100%",maxWidth:size||460,maxHeight:"88vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 20px 60px rgba(0,0,0,0.16), 0 4px 16px rgba(0,0,0,0.08)"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"17px 22px 16px",borderBottom:"0.5px solid var(--color-border-tertiary)"}}><span style={{fontWeight:500,fontSize:16}}>{title}</span><button onClick={onClose} style={{background:"var(--color-background-secondary)",border:"none",width:28,height:28,borderRadius:99,cursor:"pointer",color:"var(--color-text-secondary)",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button></div><div style={{padding:"20px 22px",overflowY:"auto",flex:1,display:"grid",gap:16}}>{children}</div></div></div>;}

// ─── HORARIO STATUS ────────────────────────────────────
function HorarioStatus({horarios}){const a=isAbierto(horarios),h=getHorarioHoy(horarios);return <div style={{display:"flex",alignItems:"center",gap:6}}><Dot color={a?"#1D9E75":"#E24B4A"}/><span style={{fontSize:13,color:a?"#27500A":"#791F1F",fontWeight:500}}>{a?"Abierto ahora":"Cerrado ahora"}</span>{h?.franja?.hora&&<span style={{fontSize:12,color:"var(--color-text-secondary)"}}>· Hoy {h.franja.hora}</span>}</div>;}

// ─── INFO ROW ──────────────────────────────────────────
function InfoRow({icon,bg,label}){return <div style={{display:"flex",alignItems:"center",gap:10}}><div style={{width:28,height:28,borderRadius:8,background:bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{icon}</div><span style={{fontSize:14}}>{label}</span></div>;}

// ─── CONTACTO PANEL (admin) ────────────────────────────
function ContactoPanel({comercio,onSave}){
  const [open,setOpen]=useState(false);const [editing,setEditing]=useState(false);const [draft,setDraft]=useState(null);
  function startEdit(){setDraft(JSON.parse(JSON.stringify(comercio.contacto||{instagram:"",telefono:"",horarios:[]})));setEditing(true);}
  function addH(){setDraft(d=>({...d,horarios:[...d.horarios,{dia:"",hora:""}]}));}
  function removeH(i){setDraft(d=>({...d,horarios:d.horarios.filter((_,j)=>j!==i)}));}
  function updH(i,f,v){setDraft(d=>({...d,horarios:d.horarios.map((h,j)=>j===i?{...h,[f]:v}:h)}));}
  const c=comercio.contacto||{};const hasInfo=c.instagram||c.telefono||c.horarios?.length>0;
  return <div style={{...S.card,overflow:"hidden"}}>
    <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:12,padding:"13px 16px",cursor:"pointer",userSelect:"none"}}>
      <div style={{width:32,height:32,borderRadius:9,background:"var(--color-background-secondary)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="var(--color-text-secondary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="10" r="3" stroke="var(--color-text-secondary)" strokeWidth="1.8"/></svg></div>
      <div style={{flex:1}}><div style={{fontSize:14}}>Información de contacto</div>{!open&&hasInfo&&<div style={{fontSize:12,color:"var(--color-text-secondary)",marginTop:2}}>{[c.instagram&&`@${c.instagram}`,c.telefono].filter(Boolean).join(" · ")}</div>}</div>
      <svg width="14" height="14" viewBox="0 0 12 12" fill="none" style={{transition:"transform .2s",transform:open?"rotate(180deg)":"rotate(0)",flexShrink:0}}><path d="M2 4l4 4 4-4" stroke="var(--color-text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </div>
    {open&&!editing&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",padding:"14px 16px",background:"var(--color-background-secondary)"}}>
      {!hasInfo&&<p style={{fontSize:13,color:"var(--color-text-secondary)",margin:"0 0 12px"}}>Sin información cargada.</p>}
      {hasInfo&&<div style={{display:"grid",gap:10,marginBottom:14}}>
        {c.instagram&&<InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="5" stroke="#72243E" strokeWidth="1.8"/><circle cx="12" cy="12" r="5" stroke="#72243E" strokeWidth="1.8"/><circle cx="17.5" cy="6.5" r="1" fill="#72243E"/></svg>} bg="#FBEAF0" label={`@${c.instagram}`}/>}
        {c.telefono&&<InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.85 13 19.79 19.79 0 01.77 4.38 2 2 0 012.76 2.2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.06 6.06l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="#085041" strokeWidth="1.8"/></svg>} bg="#E1F5EE" label={c.telefono}/>}
        {c.horarios?.length>0&&<div style={{display:"flex",gap:10}}><div style={{width:28,height:28,borderRadius:8,background:"#E6F1FB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#0C447C" strokeWidth="1.8"/><path d="M12 6v6l4 2" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div><div style={{display:"grid",gap:2}}>{c.horarios.map((h,i)=><div key={i} style={{fontSize:13}}><span style={{color:"var(--color-text-secondary)"}}>{h.dia}: </span><span>{h.hora}</span></div>)}</div></div>}
      </div>}
      <Btn small onClick={startEdit}>Editar información</Btn>
    </div>}
    {open&&editing&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",padding:"16px",background:"var(--color-background-secondary)",display:"grid",gap:14}}>
      <Field label="Instagram"><div style={{display:"flex",border:"0.5px solid var(--color-border-secondary)",borderRadius:R.md,overflow:"hidden",background:"var(--color-background-primary)"}}><span style={{padding:"0 10px",fontSize:14,color:"var(--color-text-secondary)",borderRight:"0.5px solid var(--color-border-tertiary)",height:36,display:"flex",alignItems:"center"}}>@</span><input value={draft.instagram||""} onChange={e=>setDraft(d=>({...d,instagram:e.target.value.replace("@","")}))} placeholder="nombrecomercio" style={{border:"none",flex:1,padding:"0 10px",fontSize:14,background:"transparent",outline:"none",height:36}}/></div></Field>
      <Field label="Teléfono"><input value={draft.telefono||""} onChange={e=>setDraft(d=>({...d,telefono:e.target.value}))} placeholder="11 XXXX-XXXX" style={{width:"100%",boxSizing:"border-box"}}/></Field>
      <Field label="Horarios" hint={<button onClick={addH} style={{fontSize:12,padding:"2px 9px",borderRadius:R.sm,border:"0.5px solid var(--color-border-secondary)",background:"transparent",cursor:"pointer",color:"var(--color-text-secondary)"}}>+ Agregar</button>}>
        <div style={{display:"grid",gap:7}}>{draft.horarios.map((h,i)=><div key={i} style={{display:"flex",gap:7,alignItems:"center"}}><input value={h.dia} onChange={e=>updH(i,"dia",e.target.value)} placeholder="Lunes a viernes" style={{flex:1.3,minWidth:0,fontSize:13}}/><input value={h.hora} onChange={e=>updH(i,"hora",e.target.value)} placeholder="12:00 – 23:00" style={{flex:1,minWidth:0,fontSize:13}}/><IconBtn danger onClick={()=>removeH(i)}>×</IconBtn></div>)}{draft.horarios.length===0&&<p style={{fontSize:13,color:"var(--color-text-tertiary)",margin:0}}>Sin horarios.</p>}</div>
      </Field>
      <div style={{display:"flex",gap:8}}><Btn primary full onClick={()=>{onSave(draft);setEditing(false);}}>Guardar</Btn><Btn onClick={()=>setEditing(false)}>Cancelar</Btn></div>
    </div>}
  </div>;
}

// ─── CONTACTO PANEL (cliente) ──────────────────────────
function ContactoClientePanel({contacto}){
  const [open,setOpen]=useState(false);const c=contacto||{};
  return <div style={{...S.card,overflow:"hidden",marginBottom:16}}>
    <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",cursor:"pointer",userSelect:"none"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" stroke="var(--color-text-secondary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="10" r="3" stroke="var(--color-text-secondary)" strokeWidth="1.8"/></svg><span style={{flex:1,fontSize:14,color:"var(--color-text-secondary)"}}>Contacto y horarios</span><svg width="13" height="13" viewBox="0 0 12 12" fill="none" style={{transition:"transform .2s",transform:open?"rotate(180deg)":"rotate(0)"}}><path d="M2 4l4 4 4-4" stroke="var(--color-text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
    {open&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",padding:"14px 16px",background:"var(--color-background-secondary)",display:"grid",gap:10}}>
      {c.instagram&&<InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="5" stroke="#72243E" strokeWidth="1.8"/><circle cx="12" cy="12" r="5" stroke="#72243E" strokeWidth="1.8"/><circle cx="17.5" cy="6.5" r="1" fill="#72243E"/></svg>} bg="#FBEAF0" label={`@${c.instagram}`}/>}
      {c.telefono&&<InfoRow icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.85 13 19.79 19.79 0 01.77 4.38 2 2 0 012.76 2.2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.06 6.06l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="#085041" strokeWidth="1.8"/></svg>} bg="#E1F5EE" label={c.telefono}/>}
      {c.horarios?.length>0&&<div style={{display:"flex",gap:10}}><div style={{width:28,height:28,borderRadius:8,background:"#E6F1FB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#0C447C" strokeWidth="1.8"/><path d="M12 6v6l4 2" stroke="#0C447C" strokeWidth="1.8" strokeLinecap="round"/></svg></div><div style={{display:"grid",gap:3}}>{c.horarios.map((h,i)=><div key={i} style={{fontSize:13}}><span style={{color:"var(--color-text-secondary)"}}>{h.dia}: </span><span>{h.hora}</span></div>)}</div></div>}
    </div>}
  </div>;
}

// ─── AI AGENT ──────────────────────────────────────────
function AIAgent({comercio,onUpdateComercio,onClose}){
  const [msgs,setMsgs]=useState([{role:"assistant",text:`Hola! Soy tu asistente para **${comercio.nombre}**. Puedo ayudarte a gestionar tu menú, ingredientes, envíos y métodos de pago.\n\n¿Qué necesitás?`}]);
  const [input,setInput]=useState("");const [loading,setLoading]=useState(false);const bottomRef=useRef(null);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth"});},[msgs]);
  async function send(){
    if(!input.trim()||loading)return;const userMsg=input.trim();setInput("");setMsgs(p=>[...p,{role:"user",text:userMsg}]);setLoading(true);
    const sys=`Sos un asistente para "${comercio.nombre}". Estado: ${JSON.stringify({menu:comercio.menu.map(i=>({id:i.id,nombre:i.nombre,cat:i.cat,precio:i.precio,activo:i.on})),envios:comercio.envios,pagos:comercio.pagos})}. Acciones: toggle_item{itemId,on}, toggle_envio{envioId,on}, toggle_pago{pagoId,on}, update_precio{itemId,precio}, add_item{nombre,cat,precio,descripcion,ingredientes:[{nombre,on,removable}]}. Formato: <action>{...}</action>. Respondé en español.`;
    try{const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:800,system:sys,messages:[...msgs.filter((_,i)=>i>0).map(m=>({role:m.role,content:m.text})),{role:"user",content:userMsg}]})});
      const d=await res.json();const full=d.content?.[0]?.text||"Sin respuesta.";const am=full.match(/<action>([\s\S]*?)<\/action>/);const text=full.replace(/<action>[\s\S]*?<\/action>/g,"").trim();
      if(am){try{const a=JSON.parse(am[1].trim());let u={...comercio};if(a.type==="toggle_item")u={...u,menu:u.menu.map(i=>i.id===a.itemId?{...i,on:a.on}:i)};else if(a.type==="toggle_envio")u={...u,envios:u.envios.map(e=>e.id===a.envioId?{...e,on:a.on}:e)};else if(a.type==="toggle_pago")u={...u,pagos:u.pagos.map(p=>p.id===a.pagoId?{...p,on:a.on}:p)};else if(a.type==="update_precio")u={...u,menu:u.menu.map(i=>i.id===a.itemId?{...i,precio:a.precio}:i)};else if(a.type==="add_item"){const id=Math.max(0,...u.menu.map(i=>i.id))+1;u={...u,menu:[...u.menu,{id,cat:a.cat||"Principales",nombre:a.nombre,precio:a.precio||0,on:true,descripcion:a.descripcion||"",ingredientes:(a.ingredientes||[]).map((g,j)=>({id:j+1,nombre:g.nombre,on:true,removable:g.removable!==false}))}]};} onUpdateComercio(u);}catch(e){}}
      setMsgs(p=>[...p,{role:"assistant",text}]);}catch(e){setMsgs(p=>[...p,{role:"assistant",text:"Error. Intentá de nuevo."}]);}setLoading(false);
  }
  function renderText(t){return t.split(/(\*\*[^*]+\*\*)/g).map((p,i)=>p.startsWith("**")&&p.endsWith("**")?<strong key={i}>{p.slice(2,-2)}</strong>:<span key={i}>{p}</span>);}
  return <Modal title={`Asistente IA — ${comercio.nombre}`} onClose={onClose} size={500}>
    <div style={{display:"flex",flexDirection:"column",gap:0}}>
      <div style={{overflowY:"auto",display:"flex",flexDirection:"column",gap:10,maxHeight:320,paddingBottom:4}}>
        {msgs.map((m,i)=><div key={i} style={{display:"flex",justifyContent:m.role==="user"?"flex-end":"flex-start"}}><div style={{maxWidth:"85%",padding:"10px 14px",borderRadius:m.role==="user"?"14px 14px 4px 14px":"14px 14px 14px 4px",background:m.role==="user"?"var(--color-text-primary)":"var(--color-background-secondary)",color:m.role==="user"?"var(--color-background-primary)":"var(--color-text-primary)",fontSize:14,lineHeight:1.55,whiteSpace:"pre-wrap"}}>{renderText(m.text)}</div></div>)}
        {loading&&<div style={{display:"flex",justifyContent:"flex-start"}}><div style={{padding:"10px 14px",borderRadius:"14px 14px 14px 4px",background:"var(--color-background-secondary)",fontSize:14,color:"var(--color-text-secondary)"}}>Pensando...</div></div>}
        <div ref={bottomRef}/>
      </div>
      <div style={{display:"flex",gap:8,paddingTop:12,borderTop:"0.5px solid var(--color-border-tertiary)",marginTop:4}}>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Escribí tu consulta..." style={{flex:1,fontSize:14}}/>
        <Btn primary small onClick={send} disabled={!input.trim()||loading}>Enviar</Btn>
      </div>
    </div>
  </Modal>;
}

// ─── LOGIN ─────────────────────────────────────────────
function LoginScreen({onLogin}){
  const [u,setU]=useState("");const [p,setP]=useState("");const [err,setErr]=useState("");const [show,setShow]=useState(false);
  function go(){const user=USERS.find(x=>x.usuario===u.trim()&&x.password===p);if(user){setErr("");onLogin(user);}else setErr("Usuario o contraseña incorrectos.");}
  return <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",padding:"32px 16px",background:"var(--color-background-secondary)"}}>
    <div style={{width:"100%",maxWidth:380}}>
      <div style={{textAlign:"center",marginBottom:28}}>
        <div style={{width:52,height:52,borderRadius:14,background:"#EEEDFE",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" stroke="#3C3489" strokeWidth="1.8"/><path d="M7 11V7a5 5 0 0110 0v4" stroke="#3C3489" strokeWidth="1.8" strokeLinecap="round"/></svg></div>
        <div style={{fontSize:22,fontWeight:500,marginBottom:4}}>Bienvenido</div>
        <div style={{fontSize:13,color:"var(--color-text-secondary)"}}>Ingresá con tu cuenta para continuar</div>
      </div>
      <div style={{background:"var(--color-background-primary)",borderRadius:R.xl,padding:"28px 24px",border:"0.5px solid var(--color-border-tertiary)",boxShadow:"0 4px 24px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)",display:"grid",gap:14}}>
        <Field label="Usuario"><input value={u} onChange={e=>setU(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} placeholder="Ej: parrilla" style={{width:"100%",boxSizing:"border-box"}} autoFocus/></Field>
        <Field label="Contraseña"><div style={{position:"relative"}}><input type={show?"text":"password"} value={p} onChange={e=>setP(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} placeholder="••••••••" style={{width:"100%",boxSizing:"border-box",paddingRight:50}}/><button onClick={()=>setShow(s=>!s)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"var(--color-text-secondary)",fontSize:12}}>{show?"Ocultar":"Ver"}</button></div></Field>
        {err&&<div style={{fontSize:13,color:"var(--color-text-danger)",background:"var(--color-background-danger)",borderRadius:R.md,padding:"9px 12px"}}>{err}</div>}
        <Btn primary full onClick={go}>Ingresar</Btn>
      </div>
      <div style={{marginTop:20,background:"var(--color-background-secondary)",borderRadius:R.lg,padding:"14px 16px"}}>
        <div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:.9,marginBottom:8}}>Cuentas de prueba</div>
        {USERS.map(x=><div key={x.id} onClick={()=>{setU(x.usuario);setP(x.password);setErr("");}} style={{display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:12,padding:"5px 0",cursor:"pointer",borderBottom:"0.5px solid var(--color-border-tertiary)"}}><span style={{color:"var(--color-text-primary)"}}>{x.nombre}</span><span style={{color:"var(--color-text-tertiary)",fontFamily:"var(--font-mono)",fontSize:11}}>{x.usuario} / {x.password}</span></div>)}
      </div>
    </div>
  </div>;
}

// ─── VISTA PEDIDOS ─────────────────────────────────────
function VistaPedidos({comercioId, pedidos, onUpdatePedido}){
  const [filtro,setFiltro]=useState("activos");
  const [detalle,setDetalle]=useState(null);

  const misPedidos = pedidos.filter(p=>p.comercioId===comercioId);
  const activos = misPedidos.filter(p=>p.estado!=="entregado");
  const historial = misPedidos.filter(p=>p.estado==="entregado");
  const visibles = filtro==="activos" ? activos : historial;

  function nextEstado(pedido){
    const est=ESTADOS.find(e=>e.id===pedido.estado);
    if(!est?.next) return;
    onUpdatePedido(pedido.id,{estado:est.next});
  }
  function rechazar(id){ onUpdatePedido(id,{estado:"entregado",rechazado:true}); }

  const estadoChip = (p) => {
    const e=ESTADOS.find(x=>x.id===p.estado);
    return <Chip c={p.rechazado?"red":e?.color||"gray"}>{p.rechazado?"Rechazado":e?.label||p.estado}</Chip>;
  };

  const pendientes = activos.filter(p=>p.estado==="pendiente").length;

  return <div>
    {/* Header */}
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <span style={{fontSize:18,fontWeight:500}}>Pedidos</span>
        {pendientes>0&&<span style={{background:"#E24B4A",color:"#fff",borderRadius:99,fontSize:11,fontWeight:500,padding:"2px 8px"}}>{pendientes} nuevo{pendientes>1?"s":""}</span>}
      </div>
      <div style={{display:"flex",gap:0,border:"0.5px solid var(--color-border-secondary)",borderRadius:R.md,overflow:"hidden"}}>
        {[["activos","Activos"],["historial","Historial"]].map(([id,label])=><button key={id} onClick={()=>setFiltro(id)} style={{background:filtro===id?"var(--color-text-primary)":"transparent",color:filtro===id?"var(--color-background-primary)":"var(--color-text-secondary)",border:"none",padding:"6px 14px",cursor:"pointer",fontSize:13}}>{label}</button>)}
      </div>
    </div>

    {visibles.length===0&&<div style={{textAlign:"center",padding:"40px 0",color:"var(--color-text-secondary)"}}>
      <div style={{fontSize:32,marginBottom:8,opacity:.25}}>📋</div>
      <div style={{fontSize:13}}>{filtro==="activos"?"No hay pedidos activos.":"Sin historial de pedidos."}</div>
    </div>}

    <div style={{display:"grid",gap:10}}>
      {visibles.sort((a,b)=>new Date(b.hora)-new Date(a.hora)).map(ped=>{
        const est=ESTADOS.find(e=>e.id===ped.estado);
        return <div key={ped.id} style={{...S.card,overflow:"hidden"}}>
          {/* Card header */}
          <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"13px 16px"}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <span style={{fontWeight:500,fontSize:15}}>#{String(ped.id).padStart(4,"0")}</span>
                {estadoChip(ped)}
                <span style={{fontSize:12,color:"var(--color-text-tertiary)",marginLeft:"auto"}}>{timeAgo(ped.hora)}</span>
              </div>
              <div style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:2}}>
                <span style={{fontWeight:400,color:"var(--color-text-primary)"}}>{ped.cliente.nombre}</span>
                {" · "}{ped.cliente.direccion}
              </div>
              <div style={{fontSize:13,color:"var(--color-text-secondary)"}}>
                {ped.items.map(i=>`${i.nombre} ×${i.qty}`).join(", ")}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}>
                <span style={{fontSize:14,fontWeight:500}}>$ {ped.total.toLocaleString("es-AR")}</span>
                <Chip c="gray" small>{ped.envio.tipo}</Chip>
                <Chip c="gray" small>{ped.pago.metodo}</Chip>
              </div>
            </div>
          </div>

          {/* Acciones */}
          {!ped.rechazado&&ped.estado!=="entregado"&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",padding:"10px 16px",display:"flex",gap:8,alignItems:"center",background:"var(--color-background-secondary)"}}>
            <button onClick={()=>setDetalle(ped)} style={{fontSize:13,padding:"6px 12px",borderRadius:R.md,border:"0.5px solid var(--color-border-secondary)",background:"transparent",cursor:"pointer",color:"var(--color-text-secondary)"}}>Ver detalle</button>
            <div style={{flex:1}}/>
            {ped.estado==="pendiente"&&<Btn small danger ghost onClick={()=>rechazar(ped.id)}>Rechazar</Btn>}
            {est?.next&&<Btn small primary onClick={()=>nextEstado(ped)}>{est.nextLabel}</Btn>}
          </div>}
          {ped.estado==="entregado"&&!ped.rechazado&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",padding:"10px 16px",background:"var(--color-background-secondary)"}}>
            <button onClick={()=>setDetalle(ped)} style={{fontSize:13,padding:"6px 12px",borderRadius:R.md,border:"0.5px solid var(--color-border-secondary)",background:"transparent",cursor:"pointer",color:"var(--color-text-secondary)"}}>Ver detalle</button>
          </div>}
        </div>;
      })}
    </div>

    {/* Detalle modal */}
    {detalle&&<Modal title={`Pedido #${String(detalle.id).padStart(4,"0")}`} onClose={()=>setDetalle(null)}>
      <div style={{display:"grid",gap:3}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
          {estadoChip(detalle)}
          <span style={{fontSize:12,color:"var(--color-text-secondary)"}}>{timeAgo(detalle.hora)}</span>
        </div>
        <Divider m="4px 0 10px"/>
        <div style={{fontSize:12,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:.8,marginBottom:6}}>Cliente</div>
        <div style={{fontSize:15,fontWeight:500}}>{detalle.cliente.nombre}</div>
        <div style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:8}}>{detalle.cliente.direccion}</div>
        <Divider m="4px 0 10px"/>
        <div style={{fontSize:12,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:.8,marginBottom:6}}>Productos</div>
        {detalle.items.map((it,i)=><div key={i} style={{marginBottom:8}}>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:14}}>
            <span style={{fontWeight:400}}>{it.nombre} <span style={{color:"var(--color-text-secondary)"}}>×{it.qty}</span></span>
            <span style={{fontWeight:500}}>$ {(it.precio*it.qty).toLocaleString("es-AR")}</span>
          </div>
          {it.ingredientes?.length>0&&<div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:4}}>
            {it.ingredientes.map((g,j)=><Chip key={j} c="gray" small>{g}</Chip>)}
          </div>}
        </div>)}
        <Divider m="4px 0 10px"/>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:13,padding:"2px 0"}}><span style={{color:"var(--color-text-secondary)"}}>Envío — {detalle.envio.tipo}</span><span>{detalle.envio.costo===0?"Gratis":`$ ${detalle.envio.costo.toLocaleString("es-AR")}`}</span></div>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:13,padding:"2px 0"}}><span style={{color:"var(--color-text-secondary)"}}>Método de pago</span><span>{detalle.pago.metodo}</span></div>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:16,fontWeight:500,paddingTop:8}}><span>Total</span><span>$ {detalle.total.toLocaleString("es-AR")}</span></div>
        {!detalle.rechazado&&detalle.estado!=="entregado"&&(()=>{const est=ESTADOS.find(e=>e.id===detalle.estado);return <div style={{display:"flex",gap:8,paddingTop:8}}>
          {detalle.estado==="pendiente"&&<Btn danger full onClick={()=>{rechazar(detalle.id);setDetalle(null);}}>Rechazar pedido</Btn>}
          {est?.next&&<Btn primary full onClick={()=>{nextEstado(detalle);setDetalle({...detalle,estado:est.next});}}>  {est.nextLabel}</Btn>}
        </div>;})()}
      </div>
    </Modal>}
  </div>;
}

// ─── VISTA CLIENTE ─────────────────────────────────────
function VistaCliente({comercio,onBack,onNuevoPedido}){
  const [carrito,setCarrito]=useState([]);
  const [personalizando,setPersonalizando]=useState(null);
  const [ingrTemp,setIngrTemp]=useState({});
  const [step,setStep]=useState("menu");
  const [envioSel,setEnvioSel]=useState(null);
  const [pagoSel,setPagoSel]=useState(null);
  const [catActiva,setCatActiva]=useState(null);
  const [clienteForm,setClienteForm]=useState({nombre:"",direccion:""});

  const cats=[...new Set(comercio.menu.filter(i=>i.on).map(i=>i.cat))];
  const totalItems=carrito.reduce((a,i)=>a+i.qty,0);
  const subtotal=carrito.reduce((a,i)=>a+i.precio*i.qty,0);
  const total=subtotal+(envioSel?.costo||0);
  const cerrado=comercio.contacto?.horarios?.length>0&&!isAbierto(comercio.contacto.horarios);
  const hoy=getHorarioHoy(comercio.contacto?.horarios||[]);

  function abrirPersonalizar(item){setIngrTemp(item.ingredientes.reduce((a,g)=>({...a,[g.id]:g.on}),{}));setPersonalizando(item);}
  function agregarAlCarrito(item,ingr){
    const ingActivos=item.ingredientes.filter(g=>ingr[g.id]!==false);
    const key=item.id+"_"+item.ingredientes.map(g=>ingr[g.id]!==false?1:0).join("");
    setCarrito(p=>{const ex=p.find(c=>c.key===key);return ex?p.map(c=>c.key===key?{...c,qty:c.qty+1}:c):[...p,{key,itemId:item.id,nombre:item.nombre,precio:item.precio,qty:1,ingredientes:ingActivos}];});
    setPersonalizando(null);
  }

  const STEPS=["menu","carrito","datos","envio","pago","confirmado"];
  const si=STEPS.indexOf(step);
  function StepBar(){
    if(step==="menu"||step==="confirmado")return null;
    const labels=["Pedido","Tus datos","Envío","Pago"];
    return <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:20}}>
      {labels.map((l,i)=><div key={l} style={{display:"flex",alignItems:"center",gap:4}}>
        <div style={{display:"flex",alignItems:"center",gap:5}}>
          <div style={{width:22,height:22,borderRadius:99,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:500,background:i<si-1?"#1D9E75":i===si-1?"var(--color-text-primary)":"var(--color-background-secondary)",color:i<=si-1?"#fff":"var(--color-text-secondary)"}}>{i<si-1?"✓":i+1}</div>
          <span style={{fontSize:12,color:i===si-1?"var(--color-text-primary)":"var(--color-text-secondary)",fontWeight:i===si-1?500:400}}>{l}</span>
        </div>
        {i<labels.length-1&&<div style={{width:16,height:"0.5px",background:"var(--color-border-secondary)",margin:"0 2px"}}/>}
      </div>)}
    </div>;
  }

  if(step==="menu") return <div style={{maxWidth:480,margin:"0 auto",paddingBottom:100}}>
    {personalizando&&<div style={{position:"fixed",inset:0,zIndex:100,display:"flex",alignItems:"flex-end",justifyContent:"center",background:"rgba(0,0,0,.4)"}}>
      <div style={{background:"var(--color-background-primary)",borderRadius:"20px 20px 0 0",width:"100%",maxWidth:480,maxHeight:"80vh",display:"flex",flexDirection:"column"}}><div style={{width:36,height:4,borderRadius:99,background:"var(--color-border-secondary)",margin:"12px auto 0"}}/>
        <div style={{padding:"14px 20px 0",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><div><div style={{fontWeight:500,fontSize:17}}>{personalizando.nombre}</div>{personalizando.descripcion&&<div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:2}}>{personalizando.descripcion}</div>}</div><button onClick={()=>setPersonalizando(null)} style={{background:"var(--color-background-secondary)",border:"none",width:28,height:28,borderRadius:99,cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",color:"var(--color-text-secondary)"}}>×</button></div>
        {personalizando.ingredientes.length>0&&<div style={{padding:"12px 20px",overflowY:"auto",flex:1}}><div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:.9,marginBottom:4}}>Personalizar</div>{personalizando.ingredientes.map((g,i,arr)=><div key={g.id}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><Checkbox checked={ingrTemp[g.id]!==false} onChange={()=>{if(g.removable!==false)setIngrTemp(p=>({...p,[g.id]:p[g.id]===false}));}} label={g.nombre} muted={ingrTemp[g.id]===false} disabled={g.removable===false}/>{g.removable===false&&<Chip c="amber" small>obligatorio</Chip>}</div>{i<arr.length-1&&<Divider/>}</div>)}</div>}
        <div style={{padding:"14px 20px 20px"}}><Btn primary full onClick={()=>agregarAlCarrito(personalizando,personalizando.ingredientes.length>0?ingrTemp:personalizando.ingredientes.reduce((a,g)=>({...a,[g.id]:true}),{}))}>Agregar — $ {personalizando.precio.toLocaleString("es-AR")}</Btn></div>
      </div>
    </div>}
    <div style={{padding:"22px 0 16px",display:"flex",alignItems:"center",gap:14}}>
      <Btn ghost small onClick={onBack}>←</Btn>
      <Avatar siglas={comercio.siglas} color={comercio.color} textColor={comercio.textColor} size={48}/>
      <div><div style={{fontWeight:500,fontSize:18}}>{comercio.nombre}</div>{comercio.descripcion&&<div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:2,marginBottom:4}}>{comercio.descripcion}</div>}{comercio.contacto?.horarios?.length>0&&<HorarioStatus horarios={comercio.contacto.horarios}/>}</div>
    </div>
    {(comercio.contacto?.instagram||comercio.contacto?.telefono||comercio.contacto?.horarios?.length>0)&&<ContactoClientePanel contacto={comercio.contacto}/>}
    <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:12,scrollbarWidth:"none"}}>
      <button onClick={()=>setCatActiva(null)} style={{flexShrink:0,background:!catActiva?"var(--color-text-primary)":"var(--color-background-secondary)",color:!catActiva?"var(--color-background-primary)":"var(--color-text-secondary)",border:"none",borderRadius:99,fontSize:13,padding:"6px 14px",cursor:"pointer"}}>Todo</button>
      {cats.map(cat=><button key={cat} onClick={()=>setCatActiva(catActiva===cat?null:cat)} style={{flexShrink:0,background:catActiva===cat?"var(--color-text-primary)":"var(--color-background-secondary)",color:catActiva===cat?"var(--color-background-primary)":"var(--color-text-secondary)",border:"none",borderRadius:99,fontSize:13,padding:"6px 14px",cursor:"pointer"}}>{cat}</button>)}
    </div>
    {cats.filter(c=>!catActiva||c===catActiva).map(cat=><div key={cat} style={{marginBottom:28}}>
      <div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:1,margin:"0 0 10px 2px"}}>{cat}</div>
      <div style={{display:"grid",gap:8}}>
        {comercio.menu.filter(i=>i.on&&i.cat===cat).map(item=>{const enC=carrito.filter(c=>c.itemId===item.id).reduce((a,c)=>a+c.qty,0);return <div key={item.id} style={{...S.card,padding:"14px 16px",display:"flex",alignItems:"center",gap:14,opacity:cerrado?.55:1}}>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:15}}>{item.nombre}</div>{item.descripcion&&<div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:3,lineHeight:1.4}}>{item.descripcion}</div>}<div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}><span style={{fontSize:15,fontWeight:500}}>$ {item.precio.toLocaleString("es-AR")}</span>{enC>0&&<Chip c="green">{enC} en pedido</Chip>}</div></div>
          <button onClick={()=>!cerrado&&abrirPersonalizar(item)} style={{flexShrink:0,width:36,height:36,borderRadius:99,background:cerrado?"var(--color-background-secondary)":"var(--color-text-primary)",color:cerrado?"var(--color-text-secondary)":"var(--color-background-primary)",border:"none",cursor:cerrado?"not-allowed":"pointer",fontSize:20,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
        </div>;})}
      </div>
    </div>)}
    {cerrado?<div style={{position:"fixed",bottom:20,left:"50%",transform:"translateX(-50%)",width:"calc(100% - 32px)",maxWidth:440,zIndex:50}}><div style={{background:"#FCEBEB",border:"0.5px solid #F09595",borderRadius:14,padding:"14px 18px",display:"flex",alignItems:"center",gap:12}}><Dot color="#E24B4A"/><div><div style={{fontSize:14,fontWeight:500,color:"#791F1F"}}>Cerrado en este momento</div><div style={{fontSize:12,color:"#A32D2D",marginTop:1}}>{hoy?.franja?.hora?`Hoy: ${hoy.franja.hora}`:"Sin horario para hoy"}</div></div></div></div>
    :totalItems>0&&<div style={{position:"fixed",bottom:20,left:"50%",transform:"translateX(-50%)",width:"calc(100% - 32px)",maxWidth:440,zIndex:50}}><button onClick={()=>setStep("carrito")} style={{width:"100%",background:"var(--color-text-primary)",color:"var(--color-background-primary)",border:"none",borderRadius:16,padding:"15px 20px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:15,fontWeight:500,boxShadow:"0 8px 32px rgba(0,0,0,0.22), 0 2px 8px rgba(0,0,0,0.12)"}}><span style={{background:"rgba(255,255,255,.2)",borderRadius:99,padding:"3px 11px",fontSize:13,fontWeight:400}}>{totalItems} {totalItems===1?"ítem":"ítems"}</span><span>Ver pedido</span><span>$ {subtotal.toLocaleString("es-AR")}</span></button></div>}
  </div>;

  if(step==="carrito") return <div style={{maxWidth:480,margin:"0 auto",padding:"24px 0"}}>
    <StepBar/>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}><Btn ghost small onClick={()=>setStep("menu")}>← Seguir eligiendo</Btn><div style={{flex:1,fontWeight:500,fontSize:18}}>Tu pedido</div><Chip c="gray">{totalItems} {totalItems===1?"ítem":"ítems"}</Chip></div>
    <div style={{...S.card,overflow:"hidden",marginBottom:16}}>{carrito.map((c,idx,arr)=><div key={c.key}><div style={{display:"flex",alignItems:"center",gap:14,padding:"13px 16px"}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:15}}>{c.nombre}</div><div style={{fontSize:12,color:"var(--color-text-secondary)",marginTop:3}}>{c.ingredientes.map(g=>g.nombre).join(", ")}</div></div><div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}><button onClick={()=>setCarrito(p=>p.map(x=>x.key===c.key?{...x,qty:x.qty-1}:x).filter(x=>x.qty>0))} style={{width:30,height:30,borderRadius:99,border:"0.5px solid var(--color-border-secondary)",background:"none",cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>−</button><span style={{fontSize:15,fontWeight:500,minWidth:18,textAlign:"center"}}>{c.qty}</span><button onClick={()=>setCarrito(p=>p.map(x=>x.key===c.key?{...x,qty:x.qty+1}:x))} style={{width:30,height:30,borderRadius:99,border:"0.5px solid var(--color-border-secondary)",background:"none",cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button></div><span style={{fontSize:14,fontWeight:500,minWidth:80,textAlign:"right"}}>$ {(c.precio*c.qty).toLocaleString("es-AR")}</span></div>{idx<arr.length-1&&<Divider/>}</div>)}</div>
    <div style={{display:"flex",justifyContent:"space-between",padding:"4px 4px 16px",fontSize:15}}><span style={{color:"var(--color-text-secondary)"}}>Subtotal</span><span style={{fontWeight:500}}>$ {subtotal.toLocaleString("es-AR")}</span></div>
    <Btn primary full onClick={()=>setStep("datos")}>Continuar →</Btn>
  </div>;

  if(step==="datos") return <div style={{maxWidth:480,margin:"0 auto",padding:"24px 0"}}>
    <StepBar/>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}><Btn ghost small onClick={()=>setStep("carrito")}>←</Btn><div style={{fontWeight:500,fontSize:18}}>Tus datos</div></div>
    <div style={{display:"grid",gap:14,marginBottom:20}}>
      <Field label="Nombre completo"><input value={clienteForm.nombre} onChange={e=>setClienteForm(f=>({...f,nombre:e.target.value}))} placeholder="María García" style={{width:"100%",boxSizing:"border-box"}}/></Field>
      <Field label="Dirección / referencia"><input value={clienteForm.direccion} onChange={e=>setClienteForm(f=>({...f,direccion:e.target.value}))} placeholder="Av. Corrientes 1234, CABA" style={{width:"100%",boxSizing:"border-box"}}/></Field>
    </div>
    <Btn primary full disabled={!clienteForm.nombre.trim()||!clienteForm.direccion.trim()} onClick={()=>setStep("envio")}>Continuar →</Btn>
  </div>;

  if(step==="envio") return <div style={{maxWidth:480,margin:"0 auto",padding:"24px 0"}}>
    <StepBar/>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}><Btn ghost small onClick={()=>setStep("datos")}>←</Btn><div style={{fontWeight:500,fontSize:18}}>Tipo de envío</div></div>
    <div style={{display:"grid",gap:8,marginBottom:16}}>{comercio.envios.filter(e=>e.on).map(e=><div key={e.id} onClick={()=>setEnvioSel(e)} style={{...S.card,padding:"14px 16px",cursor:"pointer",display:"flex",alignItems:"center",gap:14,border:envioSel?.id===e.id?"2px solid var(--color-text-primary)":"0.5px solid var(--color-border-tertiary)"}}><div style={{width:20,height:20,borderRadius:99,border:`2px solid ${envioSel?.id===e.id?"var(--color-text-primary)":"var(--color-border-secondary)"}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{envioSel?.id===e.id&&<div style={{width:8,height:8,borderRadius:99,background:"var(--color-text-primary)"}}/>}</div><div style={{flex:1}}><div style={{fontSize:15}}>{e.tipo}</div><div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:2}}>{e.costo===0?"Sin costo adicional":`+ $ ${e.costo.toLocaleString("es-AR")}`}</div></div>{envioSel?.id===e.id&&<Chip c="green">Seleccionado</Chip>}</div>)}</div>
    {envioSel&&<div style={{background:"var(--color-background-secondary)",borderRadius:R.lg,padding:"12px 16px",marginBottom:16,display:"flex",justifyContent:"space-between",fontSize:14}}><span style={{color:"var(--color-text-secondary)"}}>Total estimado</span><span style={{fontWeight:500}}>$ {(subtotal+envioSel.costo).toLocaleString("es-AR")}</span></div>}
    <Btn primary full disabled={!envioSel} onClick={()=>setStep("pago")}>Elegir pago →</Btn>
  </div>;

  if(step==="pago") return <div style={{maxWidth:480,margin:"0 auto",padding:"24px 0"}}>
    <StepBar/>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}><Btn ghost small onClick={()=>setStep("envio")}>←</Btn><div style={{fontWeight:500,fontSize:18}}>Método de pago</div></div>
    <div style={{display:"grid",gap:8,marginBottom:16}}>{comercio.pagos.filter(p=>p.on).map(p=><div key={p.id} onClick={()=>setPagoSel(p)} style={{...S.card,padding:"14px 16px",cursor:"pointer",display:"flex",alignItems:"center",gap:14,border:pagoSel?.id===p.id?"2px solid var(--color-text-primary)":"0.5px solid var(--color-border-tertiary)"}}><div style={{width:20,height:20,borderRadius:99,border:`2px solid ${pagoSel?.id===p.id?"var(--color-text-primary)":"var(--color-border-secondary)"}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{pagoSel?.id===p.id&&<div style={{width:8,height:8,borderRadius:99,background:"var(--color-text-primary)"}}/>}</div><span style={{flex:1,fontSize:15}}>{p.metodo}</span>{pagoSel?.id===p.id&&<Chip c="green">Seleccionado</Chip>}</div>)}</div>
    {pagoSel&&<><div style={{background:"var(--color-background-secondary)",borderRadius:R.lg,padding:"14px 16px",marginBottom:16}}>{carrito.map(c=><div key={c.key} style={{display:"flex",justifyContent:"space-between",fontSize:14,padding:"3px 0"}}><span style={{color:"var(--color-text-secondary)"}}>{c.nombre} ×{c.qty}</span><span>$ {(c.precio*c.qty).toLocaleString("es-AR")}</span></div>)}<Divider m="8px 0"/><div style={{display:"flex",justifyContent:"space-between",fontSize:14,padding:"3px 0"}}><span style={{color:"var(--color-text-secondary)"}}>{envioSel?.tipo}</span><span>{envioSel?.costo===0?"Gratis":`$ ${envioSel?.costo?.toLocaleString("es-AR")}`}</span></div><div style={{display:"flex",justifyContent:"space-between",fontSize:16,fontWeight:500,paddingTop:8}}><span>Total</span><span>$ {total.toLocaleString("es-AR")}</span></div></div>
    <Btn primary full onClick={()=>{
      onNuevoPedido({comercioId:comercio.id, estado:"pendiente", hora:new Date().toISOString(),
        cliente:clienteForm,
        items:carrito.map(c=>({nombre:c.nombre,qty:c.qty,precio:c.precio,ingredientes:c.ingredientes.map(g=>g.nombre)})),
        envio:envioSel, pago:pagoSel, total});
      setStep("confirmado");
    }}>Confirmar pedido</Btn></>}
  </div>;

  return <div style={{maxWidth:480,margin:"0 auto",padding:"48px 0",textAlign:"center"}}>
    <div style={{width:72,height:72,borderRadius:99,background:"#EAF3DE",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 20px"}}><svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="#27500A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
    <div style={{fontWeight:500,fontSize:22,marginBottom:8}}>¡Pedido confirmado!</div>
    <div style={{fontSize:14,color:"var(--color-text-secondary)",marginBottom:4}}>Tu pedido en {comercio.nombre} fue recibido.</div>
    <div style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:28}}>El comercio lo está revisando.</div>
    <div style={{...S.card,padding:"18px 20px",marginBottom:20,textAlign:"left"}}>
      <div style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:8}}>Para: {clienteForm.nombre} · {clienteForm.direccion}</div>
      {carrito.map(c=><div key={c.key} style={{display:"flex",justifyContent:"space-between",fontSize:14,padding:"4px 0"}}><span>{c.nombre} ×{c.qty}</span><span style={{color:"var(--color-text-secondary)"}}>$ {(c.precio*c.qty).toLocaleString("es-AR")}</span></div>)}
      <Divider m="10px 0"/>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:14,padding:"3px 0"}}><span style={{color:"var(--color-text-secondary)"}}>{envioSel?.tipo}</span><span>{envioSel?.costo===0?"Gratis":`$ ${envioSel?.costo?.toLocaleString("es-AR")}`}</span></div>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:16,fontWeight:500,paddingTop:8}}><span>Total</span><span>$ {total.toLocaleString("es-AR")}</span></div>
    </div>
    <Btn full onClick={()=>{setCarrito([]);setStep("menu");setEnvioSel(null);setPagoSel(null);setClienteForm({nombre:"",direccion:""});}}>Hacer otro pedido</Btn>
  </div>;
}

// ─── APP ───────────────────────────────────────────────
export default function App(){
  const [data,setData]=useState(INIT);
  const [pedidos,setPedidos]=useState(PEDIDOS_INIT);
  const [session,setSession]=useState(null);
  const [appView,setAppView]=useState("home");
  const [cid,setCid]=useState(null);
  const [tab,setTab]=useState("pedidos");
  const [modal,setModal]=useState(null);
  const [form,setForm]=useState({});
  const [editId,setEditId]=useState(null);
  const [expandedItem,setExpandedItem]=useState(null);
  const [newIngr,setNewIngr]=useState({});
  const [editIngr,setEditIngr]=useState(null);
  const [showAI,setShowAI]=useState(false);
  const [newPedidoAlert,setNewPedidoAlert]=useState(false);

  const upd=(id,fn)=>setData(p=>p.map(c=>c.id===id?fn(c):c));
  const comercio=data.find(c=>c.id===cid);
  function updItem(iid,fn){upd(cid,c=>({...c,menu:c.menu.map(i=>i.id===iid?fn(i):i)}));}
  function saveEditIngr(){if(!editIngr?.nombre?.trim())return;updItem(editIngr.itemId,i=>({...i,ingredientes:i.ingredientes.map(x=>x.id===editIngr.ingrId?{...x,nombre:editIngr.nombre.trim()}:x)}));setEditIngr(null);}

  function onNuevoPedido(pedido){
    const id=Math.max(...pedidos.map(p=>p.id))+1;
    setPedidos(p=>[...p,{...pedido,id}]);
    setNewPedidoAlert(true);
    setTimeout(()=>setNewPedidoAlert(false),4000);
  }

  function onUpdatePedido(id,changes){setPedidos(p=>p.map(x=>x.id===id?{...x,...changes}:x));}

  if(!session) return <LoginScreen onLogin={user=>{setSession(user);if(user.role==="superadmin"){setCid(null);setAppView("admin-sa");}else{setCid(user.id);setTab("pedidos");setAppView("admin-c");}}}/>;

  const misPedidosActivos = session.role==="comercio" ? pedidos.filter(p=>p.comercioId===session.id&&p.estado!=="entregado").length : 0;

  function Topbar(){
    return <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24,paddingBottom:16,borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{width:30,height:30,borderRadius:8,background:"#EEEDFE",display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" stroke="#3C3489" strokeWidth="2"/><path d="M7 11V7a5 5 0 0110 0v4" stroke="#3C3489" strokeWidth="2" strokeLinecap="round"/></svg></div>
        <span style={{fontSize:13,color:"var(--color-text-secondary)"}}>{session.nombre}</span>
        <Chip c={session.role==="superadmin"?"purple":"teal"} small>{session.role==="superadmin"?"Super admin":"Comercio"}</Chip>
      </div>
      <button onClick={()=>{setSession(null);setAppView("home");setCid(null);}} style={{fontSize:12,padding:"4px 10px",borderRadius:R.md,border:"0.5px solid var(--color-border-secondary)",background:"transparent",cursor:"pointer",color:"var(--color-text-secondary)"}}>Cerrar sesión</button>
    </div>;
  }

  function renderModal(){
    if(!modal)return null;
    if(modal==="addComercio"||modal==="editComercio"){const isEdit=modal==="editComercio";return <Modal title={isEdit?"Editar comercio":"Nuevo comercio"} onClose={()=>setModal(null)}><Field label="Nombre"><input value={form.nombre||""} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} placeholder="La Parrilla del Sur" style={{width:"100%",boxSizing:"border-box"}}/></Field><Field label="Siglas" hint="2 letras"><input value={form.siglas||""} onChange={e=>setForm(f=>({...f,siglas:e.target.value.toUpperCase().slice(0,2)}))} placeholder="PS" style={{width:72}}/></Field><Field label="Descripción"><input value={form.descripcion||""} onChange={e=>setForm(f=>({...f,descripcion:e.target.value}))} placeholder="Breve descripción" style={{width:"100%",boxSizing:"border-box"}}/></Field><Field label="Color"><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{PALETA.map(p=><div key={p.color} onClick={()=>setForm(f=>({...f,color:p.color,textColor:p.text}))} style={{width:32,height:32,borderRadius:9,background:p.color,cursor:"pointer",border:form.color===p.color?"2px solid var(--color-text-primary)":"2px solid transparent"}}/>)}</div></Field><Btn primary full onClick={()=>{if(!form.nombre||!form.siglas)return;const slug=form.nombre.toLowerCase().replace(/\s+/g,"-").normalize("NFD").replace(/[\u0300-\u036f]/g,"");if(isEdit)upd(editId,c=>({...c,...form}));else{const id=Math.max(...data.map(c=>c.id))+1;setData(p=>[...p,{id,nombre:form.nombre,siglas:form.siglas,slug,descripcion:form.descripcion||"",color:form.color||PALETA[0].color,textColor:form.textColor||PALETA[0].text,activo:true,menu:[],envios:[],pagos:[],contacto:{instagram:"",telefono:"",horarios:[]}}]);}setModal(null);}}>{isEdit?"Guardar cambios":"Crear comercio"}</Btn></Modal>;}
    if(modal==="addItem"||modal==="editItem"){const isEdit=modal==="editItem";return <Modal title={isEdit?"Editar producto":"Nuevo producto"} onClose={()=>setModal(null)}><Field label="Nombre"><input value={form.nombre||""} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} placeholder="Milanesa napolitana" style={{width:"100%",boxSizing:"border-box"}}/></Field><Field label="Categoría"><select value={form.cat||CATS[0]} onChange={e=>setForm(f=>({...f,cat:e.target.value}))} style={{width:"100%",boxSizing:"border-box"}}>{CATS.map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Descripción"><input value={form.descripcion||""} onChange={e=>setForm(f=>({...f,descripcion:e.target.value}))} placeholder="Descripción breve" style={{width:"100%",boxSizing:"border-box"}}/></Field><Field label="Precio ($)"><input type="number" value={form.precio||""} onChange={e=>setForm(f=>({...f,precio:e.target.value}))} placeholder="0" style={{width:"100%",boxSizing:"border-box"}}/></Field><Btn primary full onClick={()=>{if(!form.nombre||!form.precio)return;if(isEdit)updItem(editId,i=>({...i,nombre:form.nombre,cat:form.cat||i.cat,descripcion:form.descripcion||"",precio:Number(form.precio)}));else{const id=Math.max(0,...comercio.menu.map(i=>i.id))+1;upd(cid,c=>({...c,menu:[...c.menu,{id,cat:form.cat||CATS[0],nombre:form.nombre,descripcion:form.descripcion||"",precio:Number(form.precio),on:true,ingredientes:[]}]}));}setModal(null);}}>{isEdit?"Guardar cambios":"Agregar producto"}</Btn></Modal>;}
    if(modal==="addEnvio")return <Modal title="Nuevo tipo de envío" onClose={()=>setModal(null)}><Field label="Tipo"><select value={form.tipo||ENVIOS_OPT[0]} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))} style={{width:"100%",boxSizing:"border-box"}}>{ENVIOS_OPT.map(t=><option key={t}>{t}</option>)}</select></Field><Field label="Costo ($)"><input type="number" value={form.costo||""} onChange={e=>setForm(f=>({...f,costo:e.target.value}))} placeholder="0" style={{width:"100%",boxSizing:"border-box"}}/></Field><Btn primary full onClick={()=>{const id=Math.max(0,...comercio.envios.map(e=>e.id))+1;upd(cid,c=>({...c,envios:[...c.envios,{id,tipo:form.tipo||ENVIOS_OPT[0],costo:Number(form.costo||0),on:true}]}));setModal(null);}}>Agregar envío</Btn></Modal>;
    if(modal==="addPago"){const disp=PAGOS_OPT.filter(m=>!comercio.pagos.find(p=>p.metodo===m));return <Modal title="Nuevo método de pago" onClose={()=>setModal(null)}><Field label="Método"><select value={form.metodo||disp[0]} onChange={e=>setForm(f=>({...f,metodo:e.target.value}))} style={{width:"100%",boxSizing:"border-box"}}>{disp.map(m=><option key={m}>{m}</option>)}</select></Field><Btn primary full onClick={()=>{const id=Math.max(0,...comercio.pagos.map(p=>p.id))+1;upd(cid,c=>({...c,pagos:[...c.pagos,{id,metodo:form.metodo||disp[0],on:true}]}));setModal(null);}}>Agregar método</Btn></Modal>;}
  }

  // ── HOME ──
  if(appView==="home") return <div style={{padding:"32px 0",maxWidth:520,margin:"0 auto"}}>
    <div style={{marginBottom:28}}><div style={{fontSize:11,fontWeight:500,letterSpacing:1.2,color:"var(--color-text-secondary)",textTransform:"uppercase",marginBottom:8}}>Plataforma de delivery</div><div style={{fontSize:26,fontWeight:500,marginBottom:4}}>Bienvenido</div><div style={{fontSize:14,color:"var(--color-text-secondary)"}}>Explorá el menú de nuestros comercios.</div></div>
    <div onClick={()=>{if(session?.role==="superadmin")setAppView("admin-sa");else if(session?.role==="comercio"){setCid(session.id);setTab("pedidos");setAppView("admin-c");}else setSession(null);}} style={{...S.card,cursor:"pointer",padding:"18px 20px",display:"flex",alignItems:"center",gap:16,marginBottom:24}}>
      <div style={{width:44,height:44,borderRadius:12,background:"#EEEDFE",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" stroke="#3C3489" strokeWidth="1.8"/><path d="M7 11V7a5 5 0 0110 0v4" stroke="#3C3489" strokeWidth="1.8" strokeLinecap="round"/></svg></div>
      <div style={{flex:1}}><div style={{fontWeight:500,fontSize:16}}>{session?"Ir al panel":"Acceso administradores"}</div><div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:3}}>{session?`Sesión: ${session.nombre}`:"Ingresá con tu usuario y contraseña"}</div></div>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 4l4 4-4 4" stroke="var(--color-text-tertiary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </div>
    <div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:1,marginBottom:12}}>Elegí un comercio</div>
    <div style={{display:"grid",gap:10}}>{data.filter(c=>c.activo).map(c=><div key={c.id} onClick={()=>{setCid(c.id);setAppView("cliente");}} style={{...S.card,cursor:"pointer",padding:"16px",display:"flex",alignItems:"center",gap:14}}>
      <Avatar siglas={c.siglas} color={c.color} textColor={c.textColor} size={46}/>
      <div style={{flex:1,minWidth:0}}><div style={{fontWeight:500,fontSize:15}}>{c.nombre}</div><div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.descripcion}</div><div style={{display:"flex",gap:6,marginTop:6,flexWrap:"wrap"}}><Chip c="gray" small>{c.menu.filter(i=>i.on).length} productos</Chip>{c.contacto?.horarios?.length>0&&<HorarioStatus horarios={c.contacto.horarios}/>}</div></div>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 4l4 4-4 4" stroke="var(--color-text-tertiary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </div>)}</div>
  </div>;

  if(appView==="cliente") return <VistaCliente comercio={data.find(c=>c.id===cid)} onBack={()=>setAppView("home")} onNuevoPedido={onNuevoPedido}/>;

  // ── SUPER ADMIN ──
  if(appView==="admin-sa") return <div style={{padding:"24px 0",maxWidth:640,margin:"0 auto"}}>
    {renderModal()}<Topbar/>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}><div style={{fontSize:20,fontWeight:500}}>Comercios</div><Btn small onClick={()=>{setForm({nombre:"",siglas:"",descripcion:"",color:PALETA[0].color,textColor:PALETA[0].text});setModal("addComercio");}}>+ Nuevo comercio</Btn></div>
    <div style={{display:"grid",gap:10,marginBottom:24}}>{data.map(c=><div key={c.id} style={{...S.card,padding:"16px 18px",display:"flex",alignItems:"center",gap:14}}>
      <Avatar siglas={c.siglas} color={c.color} textColor={c.textColor}/>
      <div style={{flex:1,minWidth:0}}><div style={{fontWeight:500,fontSize:15,marginBottom:5}}>{c.nombre}</div><div style={{display:"flex",gap:5,flexWrap:"wrap"}}><Chip c="gray" small>{c.menu.length} productos</Chip><Chip c="gray" small>{pedidos.filter(p=>p.comercioId===c.id&&p.estado!=="entregado").length} pedidos activos</Chip><Chip c={c.activo?"green":"red"} small>{c.activo?"Activo":"Inactivo"}</Chip></div></div>
      <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
        <Toggle val={c.activo} onChange={v=>upd(c.id,x=>({...x,activo:v}))}/>
        <Btn small onClick={()=>{setForm({nombre:c.nombre,siglas:c.siglas,descripcion:c.descripcion||"",color:c.color,textColor:c.textColor});setEditId(c.id);setModal("editComercio");}}>Editar</Btn>
        <Btn small onClick={()=>{setCid(c.id);setTab("pedidos");setAppView("admin-c");}}>Gestionar →</Btn>
      </div>
    </div>)}</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>{[["Activos",data.filter(c=>c.activo).length],["Pedidos hoy",pedidos.length],["En preparación",pedidos.filter(p=>p.estado==="preparando").length]].map(([l,v])=><div key={l} style={{background:"var(--color-background-secondary)",borderRadius:R.lg,padding:"16px"}}><div style={{fontSize:26,fontWeight:500,marginBottom:4}}>{v}</div><div style={{fontSize:12,color:"var(--color-text-secondary)"}}>{l}</div></div>)}</div>
  </div>;

  // ── ADMIN COMERCIO ──
  const TABS=[{id:"pedidos",label:"Pedidos",badge:misPedidosActivos},{id:"menu",label:"Menú"},{id:"envios",label:"Envíos"},{id:"pagos",label:"Pagos"}];
  return <div style={{padding:"24px 0",maxWidth:640,margin:"0 auto"}}>
    {renderModal()}
    {showAI&&<AIAgent comercio={comercio} onUpdateComercio={u=>setData(p=>p.map(c=>c.id===cid?u:c))} onClose={()=>setShowAI(false)}/>}
    <Topbar/>

    {/* Alerta nuevo pedido */}
    {newPedidoAlert&&<div style={{background:"#EAF3DE",border:"0.5px solid #97C459",borderRadius:R.lg,padding:"12px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:10}}>
      <Dot color="#1D9E75"/>
      <span style={{fontSize:14,color:"#27500A",fontWeight:500}}>¡Nuevo pedido recibido!</span>
      <button onClick={()=>{setTab("pedidos");setNewPedidoAlert(false);}} style={{marginLeft:"auto",fontSize:12,padding:"4px 10px",borderRadius:R.sm,border:"0.5px solid #3B6D11",background:"transparent",cursor:"pointer",color:"#27500A"}}>Ver pedido</button>
    </div>}

    {/* Header comercio */}
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:22}}>
      {session.role==="superadmin"?<><Btn ghost small onClick={()=>setAppView("admin-sa")}>← Comercios</Btn><div style={{width:"0.5px",height:20,background:"var(--color-border-secondary)"}}/></>:<><Btn ghost small onClick={()=>setAppView("home")}>← Inicio</Btn><div style={{width:"0.5px",height:20,background:"var(--color-border-secondary)"}}/></>}
      <Avatar siglas={comercio.siglas} color={comercio.color} textColor={comercio.textColor} size={38}/>
      <div style={{flex:1}}><div style={{fontWeight:500,fontSize:16}}>{comercio.nombre}</div><div style={{fontSize:12,color:"var(--color-text-secondary)",marginTop:1}}>/menu/{comercio.slug}</div></div>
      <button onClick={()=>setShowAI(true)} style={{display:"flex",alignItems:"center",gap:6,padding:"7px 13px",borderRadius:R.md,border:"0.5px solid var(--color-border-secondary)",background:"#EEEDFE",color:"#3C3489",cursor:"pointer",fontSize:13,fontWeight:500}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#3C3489" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>IA</button>
      <Toggle val={comercio.activo} onChange={v=>upd(cid,c=>({...c,activo:v}))}/>
      <Chip c={comercio.activo?"green":"red"}>{comercio.activo?"Activo":"Inactivo"}</Chip>
    </div>

    {/* Tabs */}
    <div style={{display:"flex",borderBottom:"0.5px solid var(--color-border-tertiary)",marginBottom:22}}>
      {TABS.map(t=><button key={t.id} onClick={()=>setTab(t.id)} style={{background:"none",border:"none",borderBottom:tab===t.id?"2px solid var(--color-text-primary)":"2px solid transparent",padding:"9px 16px",cursor:"pointer",fontWeight:tab===t.id?500:400,color:tab===t.id?"var(--color-text-primary)":"var(--color-text-secondary)",fontSize:14,display:"flex",alignItems:"center",gap:6}}>
        {t.label}
        {t.badge>0&&<span style={{background:"#E24B4A",color:"#fff",borderRadius:99,fontSize:10,fontWeight:500,padding:"1px 6px",lineHeight:1.5}}>{t.badge}</span>}
      </button>)}
    </div>

    {/* PEDIDOS */}
    {tab==="pedidos"&&<VistaPedidos comercioId={cid} pedidos={pedidos} onUpdatePedido={onUpdatePedido}/>}

    {/* MENÚ */}
    {tab==="menu"&&(()=>{
      const cats=[...new Set(comercio.menu.map(i=>i.cat))];
      return <div>
        <div style={{marginBottom:20}}><ContactoPanel comercio={comercio} onSave={contacto=>upd(cid,c=>({...c,contacto}))}/></div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}><span style={{fontSize:13,color:"var(--color-text-secondary)"}}>{comercio.menu.length} productos · {comercio.menu.filter(i=>i.on).length} disponibles</span><Btn small onClick={()=>{setForm({nombre:"",cat:CATS[0],descripcion:"",precio:""});setModal("addItem");}}>+ Producto</Btn></div>
        {cats.length===0&&<div style={{textAlign:"center",padding:"40px 0",color:"var(--color-text-secondary)"}}><div style={{fontSize:28,marginBottom:8,opacity:.3}}>🍽</div><div style={{fontSize:13}}>Sin productos.</div></div>}
        {cats.map(cat=><div key={cat} style={{marginBottom:22}}>
          <div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:1,marginBottom:8,paddingLeft:2}}>{cat}</div>
          <div style={{...S.card,overflow:"hidden"}}>
            {comercio.menu.filter(i=>i.cat===cat).map((item,idx,arr)=>{
              const expanded=expandedItem===item.id;
              return <div key={item.id}>
                <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px"}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:14,color:item.on?"var(--color-text-primary)":"var(--color-text-secondary)"}}>{item.nombre}</div>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginTop:3,flexWrap:"wrap"}}><span style={{fontSize:13,fontWeight:500}}>$ {item.precio.toLocaleString("es-AR")}</span>{item.descripcion&&<span style={{fontSize:12,color:"var(--color-text-tertiary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:180}}>{item.descripcion}</span>}</div>
                    {item.ingredientes.length>0&&<div style={{marginTop:4,display:"flex",gap:4,flexWrap:"wrap"}}>{item.ingredientes.slice(0,3).map(g=><Chip key={g.id} c={g.on?"gray":"red"} small>{g.nombre}</Chip>)}{item.ingredientes.length>3&&<Chip c="gray" small>+{item.ingredientes.length-3}</Chip>}</div>}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
                    {!item.on&&<Chip c="red" small>Off</Chip>}
                    <IconBtn onClick={()=>setExpandedItem(expanded?null:item.id)}><svg width="14" height="14" viewBox="0 0 12 12" fill="none" style={{transition:"transform .2s",transform:expanded?"rotate(180deg)":"rotate(0)"}}><path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></IconBtn>
                    <Toggle val={item.on} onChange={v=>updItem(item.id,i=>({...i,on:v}))} size={20}/>
                    <IconBtn onClick={()=>{setForm({nombre:item.nombre,cat:item.cat,descripcion:item.descripcion||"",precio:item.precio});setEditId(item.id);setModal("editItem");}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></IconBtn>
                    <IconBtn danger onClick={()=>upd(cid,c=>({...c,menu:c.menu.filter(i=>i.id!==item.id)}))}>×</IconBtn>
                  </div>
                </div>
                {expanded&&<div style={{borderTop:"0.5px solid var(--color-border-tertiary)",background:"var(--color-background-secondary)",padding:"14px 16px"}}>
                  <div style={{fontSize:11,fontWeight:500,color:"var(--color-text-secondary)",textTransform:"uppercase",letterSpacing:.9,marginBottom:8}}>Ingredientes</div>
                  {item.ingredientes.length===0&&<p style={{fontSize:13,color:"var(--color-text-tertiary)",margin:"0 0 10px"}}>Sin ingredientes.</p>}
                  <div style={{display:"grid",gap:0}}>{item.ingredientes.map((g,gi,ga)=><div key={g.id}>{editIngr?.itemId===item.id&&editIngr?.ingrId===g.id?(<div style={{display:"flex",gap:8,alignItems:"center",padding:"8px 0"}}><input value={editIngr.nombre} onChange={e=>setEditIngr(p=>({...p,nombre:e.target.value}))} onKeyDown={e=>{if(e.key==="Enter")saveEditIngr();if(e.key==="Escape")setEditIngr(null);}} style={{flex:1,fontSize:13}} autoFocus/><Btn small primary onClick={saveEditIngr}>Guardar</Btn><Btn ghost small onClick={()=>setEditIngr(null)}>Cancelar</Btn></div>):(<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"1px 0"}}><div style={{display:"flex",alignItems:"center",gap:6,flex:1,minWidth:0}}><Checkbox checked={g.on} onChange={()=>updItem(item.id,i=>({...i,ingredientes:i.ingredientes.map(x=>x.id===g.id?{...x,on:!x.on}:x)}))} label={g.nombre} muted={!g.on}/>{g.removable===false&&<Chip c="amber" small>oblig.</Chip>}</div><div style={{display:"flex",alignItems:"center",flexShrink:0}}><IconBtn onClick={()=>setEditIngr({itemId:item.id,ingrId:g.id,nombre:g.nombre})}><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></IconBtn><IconBtn onClick={()=>updItem(item.id,i=>({...i,ingredientes:i.ingredientes.map(x=>x.id===g.id?{...x,removable:x.removable===false?true:false}:x)}))}>{g.removable===false?"🔓":"🔒"}</IconBtn><IconBtn danger onClick={()=>updItem(item.id,i=>({...i,ingredientes:i.ingredientes.filter(x=>x.id!==g.id)}))}>×</IconBtn></div></div>)}{gi<ga.length-1&&<Divider/>}</div>)}</div>
                  <div style={{marginTop:12,borderTop:"0.5px solid var(--color-border-tertiary)",paddingTop:12,display:"grid",gap:8}}>
                    <div style={{display:"flex",gap:8}}><input value={newIngr[item.id]?.nombre||""} onChange={e=>setNewIngr(p=>({...p,[item.id]:{...p[item.id],nombre:e.target.value}}))} onKeyDown={e=>{if(e.key==="Enter"&&newIngr[item.id]?.nombre?.trim()){const nid=Math.max(0,...item.ingredientes.map(g=>g.id))+1;updItem(item.id,i=>({...i,ingredientes:[...i.ingredientes,{id:nid,nombre:newIngr[item.id].nombre.trim(),on:true,removable:newIngr[item.id]?.removable!==false}]}));setNewIngr(p=>({...p,[item.id]:{nombre:"",removable:true}}));}}} placeholder="Nuevo ingrediente..." style={{flex:1,fontSize:13}}/><Btn small onClick={()=>{if(!newIngr[item.id]?.nombre?.trim())return;const nid=Math.max(0,...item.ingredientes.map(g=>g.id))+1;updItem(item.id,i=>({...i,ingredientes:[...i.ingredientes,{id:nid,nombre:newIngr[item.id].nombre.trim(),on:true,removable:newIngr[item.id]?.removable!==false}]}));setNewIngr(p=>({...p,[item.id]:{nombre:"",removable:true}}));}}>Agregar</Btn></div>
                    <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",userSelect:"none"}}><div onClick={()=>setNewIngr(p=>({...p,[item.id]:{...p[item.id],removable:p[item.id]?.removable===false}}))} style={{width:18,height:18,borderRadius:5,border:`1.5px solid ${newIngr[item.id]?.removable===false?"#1D9E75":"var(--color-border-secondary)"}`,background:newIngr[item.id]?.removable===false?"#1D9E75":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>{newIngr[item.id]?.removable===false&&<svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}</div><span style={{fontSize:13,color:"var(--color-text-secondary)"}}>Ingrediente obligatorio</span></label>
                  </div>
                </div>}
                {idx<arr.length-1&&<Divider/>}
              </div>;
            })}
          </div>
        </div>)}
      </div>;
    })()}

    {tab==="envios"&&<div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}><span style={{fontSize:13,color:"var(--color-text-secondary)"}}>{comercio.envios.length} tipos</span><Btn small onClick={()=>{setForm({tipo:ENVIOS_OPT[0],costo:""});setModal("addEnvio");}}>+ Envío</Btn></div><div style={{...S.card,overflow:"hidden"}}>{comercio.envios.map((e,idx,arr)=><div key={e.id}><div style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px"}}><div style={{flex:1}}><div style={{fontSize:14}}>{e.tipo}</div><div style={{fontSize:13,color:"var(--color-text-secondary)",marginTop:2}}>{e.costo===0?"Gratis":`$ ${e.costo.toLocaleString("es-AR")}`}</div></div><Toggle val={e.on} onChange={v=>upd(cid,c=>({...c,envios:c.envios.map(x=>x.id===e.id?{...x,on:v}:x)}))}/><IconBtn danger onClick={()=>upd(cid,c=>({...c,envios:c.envios.filter(x=>x.id!==e.id)}))}>×</IconBtn></div>{idx<arr.length-1&&<Divider/>}</div>)}</div></div>}

    {tab==="pagos"&&(()=>{const disp=PAGOS_OPT.filter(m=>!comercio.pagos.find(p=>p.metodo===m));return <div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}><span style={{fontSize:13,color:"var(--color-text-secondary)"}}>{comercio.pagos.length} métodos</span>{disp.length>0&&<Btn small onClick={()=>{setForm({metodo:disp[0]});setModal("addPago");}}>+ Método</Btn>}</div><div style={{...S.card,overflow:"hidden"}}>{comercio.pagos.map((p,idx,arr)=><div key={p.id}><div style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px"}}><div style={{flex:1,fontSize:14}}>{p.metodo}</div><Toggle val={p.on} onChange={v=>upd(cid,c=>({...c,pagos:c.pagos.map(x=>x.id===p.id?{...x,on:v}:x)}))}/><IconBtn danger onClick={()=>upd(cid,c=>({...c,pagos:c.pagos.filter(x=>x.id!==p.id)}))}>×</IconBtn></div>{idx<arr.length-1&&<Divider/>}</div>)}</div></div>;})()}
  </div>;
}