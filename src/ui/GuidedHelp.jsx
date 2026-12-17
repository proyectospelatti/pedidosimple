import {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {guides} from './guides';
import './guided-help.css';

const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function findTarget(root, selector) {
  const byName = selector.startsWith('@');
  const candidates = root.querySelectorAll(byName ? 'button, a, summary, [role="button"]' : selector);
  return Array.from(candidates).find(el => el.getClientRects().length && !el.closest('.tour-launch') &&
    (!byName || normalize(el.getAttribute('aria-label') || el.textContent).includes(normalize(selector.slice(1)))));
}

export function modalGuide(title) {
  const text = normalize(title);
  return [
    [/pedido manual/, 'manual'], [/pedido #|editar pedido|rechazar pedido/, 'detalle'],
    [/producto|armado guiado|composicion/, 'producto'], [/qr del menu/, 'qr'],
    [/categoria|masivo/, 'menu'], [/paleta/,'apariencia'], [/envio/,'delivery'],
    [/metodo de pago/,'pagos'], [/cupon/,'cupones'], [/suscripcion|contrasena/,'cuenta'],
    [/comercio|planes/,'admin'], [/informe/,'reportes'], [/repartidor/, 'pedidos'],
  ].find(([pattern]) => pattern.test(text))?.[1];
}

export default function GuidedHelp({topic, catalog = false, compact = false}) {
  const [open,setOpen] = useState(false);
  const trigger = useRef(null);
  if (!guides[topic]) return null;
  return <>
    <button type="button" ref={trigger} className="tour-launch" aria-haspopup="dialog"
      aria-label="Ayuda guiada" title="Ayuda guiada" onClick={() => setOpen(true)}>
      <b aria-hidden="true">?</b>{!compact && 'Ayuda guiada'}
    </button>
    {open && createPortal(<Tour key={topic} topic={topic} trigger={trigger} catalog={catalog} close={() => setOpen(false)} />,document.body)}
  </>;
}

function Tour({topic, trigger, catalog, close}) {
  const [current,setCurrent] = useState(topic);
  const [step,setStep] = useState(0);
  const [query,setQuery] = useState('');
  const dialog = useRef(null);
  const card = useRef(null);
  const ring = useRef(null);
  const [title,...steps] = guides[current || topic];
  const [heading,copy,selector] = steps[step] || [];
  const last = step === steps.length - 1;

  useLayoutEffect(() => {
    const el = dialog.current;
    const button = trigger.current;
    const parentDialog = button.closest('[role=dialog],dialog');
    const scrollables = [];
    for (let p=button.parentElement;p;p=p.parentElement) scrollables.push([p,p.scrollTop,p.scrollLeft]);
    if (parentDialog) for (const p of parentDialog.querySelectorAll('div')) {
      if (p.scrollHeight>p.clientHeight) scrollables.push([p,p.scrollTop,p.scrollLeft]);
    }
    const oldOverflow = document.documentElement.style.overflow;
    el.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      el.close();
      document.documentElement.style.overflow = oldOverflow;
      for (const [p,top,left] of scrollables) p.scrollTo({top,left,behavior:'instant'});
      button.focus({preventScroll:true});
    };
  },[]);

  useLayoutEffect(() => {
    const root = trigger.current.closest('[role=dialog],dialog') || document;
    const target = current === topic && selector ? findTarget(root,selector) : null;
    const overlay = dialog.current;
    const box = card.current;
    const highlight = ring.current;
    const place = () => {
      const h = overlay.clientHeight;
      const rect = target?.getBoundingClientRect();
      const space = h - box.offsetHeight - 34;
      const bottom = rect && rect.top >= 0 && rect.bottom < space;
      const top = rect && rect.bottom <= h && h - rect.top < space;
      highlight.hidden = !rect || (!bottom && !top);
      box.style.top = (highlight.hidden ? (h-box.offsetHeight)/2 : bottom ? h-box.offsetHeight-14 : 14) + 'px';
      if (!highlight.hidden) Object.assign(highlight.style,{
        top:rect.top-4+'px',left:rect.left-4+'px',width:rect.width+8+'px',height:rect.height+8+'px'
      });
    };
    if (target) {
      const rect = target.getBoundingClientRect();
      const offset = box.offsetHeight + 40;
      if (rect.top < 90 || rect.bottom > innerHeight-90 || (rect.top < offset && rect.bottom > innerHeight-offset)) {
        target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        if (root === document) {
          const top = Math.max(100, (innerHeight-offset-rect.height)/2);
          window.scrollBy({top:target.getBoundingClientRect().top-top,behavior:'instant'});
        }
      }
    }
    box.scrollTop = 0;
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    window.addEventListener('resize',place);
    document.addEventListener('scroll',place,true);
    return () => {
      window.removeEventListener('resize',place);
      document.removeEventListener('scroll',place,true);
      observer.disconnect();
    };
  },[current,step,topic]);

  function choose(value) { setCurrent(value); setStep(0); setQuery(''); }
  const matches = Object.entries(guides).filter(([,guide]) => normalize(guide.flat().join(' ')).includes(normalize(query)));
  return <dialog className="tour-dialog" aria-label="Ayuda guiada" ref={dialog}
    onCancel={e => { e.preventDefault(); close(); }} onKeyDown={e => e.stopPropagation()}
    onClick={e => { e.stopPropagation(); if (e.target === dialog.current) close(); }}>
    <div className="tour-ring" ref={ring} hidden />
    <section className="tour-card" ref={card}>
      <header><strong>{current ? title : 'Todas las guías'}</strong><button type="button" aria-label="Salir de la guía" onClick={close}>×</button></header>
      {current ? <>
        <progress max={steps.length} value={step+1} />
        <div aria-live="polite" aria-atomic="true">
          <small>Paso {step+1} de {steps.length}</small>
          <h2>{heading}</h2>
          <p>{copy}</p>
        </div>
        <footer>
          {catalog && <button type="button" onClick={() => choose(null)}>Temas</button>}
          {step > 0 && <button type="button" onClick={() => setStep(step-1)}>Atrás</button>}
          <button className="tour-next" type="button" onClick={() => last ? close() : setStep(step+1)}>{last ? 'Finalizar' : 'Siguiente'}</button>
        </footer>
      </> : <>
        <input type="search" aria-label="Buscar una guía" placeholder="Buscar una guía" value={query} onChange={e => setQuery(e.target.value)} />
        <button type="button" onClick={() => choose(topic)}>Volver a esta pantalla</button>
        {!matches.length && <p>Probá con otra palabra.</p>}
        {matches.map(([key,guide]) => <button type="button" key={key} onClick={() => choose(key)}>{guide[0]} →</button>)}
      </>}
    </section>
  </dialog>;
}
