import { useState } from 'react';
import { formatCommercePrice } from '../lib/commerceCurrency.js';
import { getItemUnidadesActivas } from '../lib/menuPricing.js';
import './product-guide.css';

const uid = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
const option = (nombre = '', on = false) => ({ id: uid(), nombre, on, removable: true, extra: '' });
const group = (nombre = '', names = [], rule = 'extras') => ({
  id: uid(), nombre, min: rule === 'one' ? 1 : null, max: rule === 'one' ? 1 : null,
  ingredientes: names.map(name => option(name, rule === 'included')),
});
const examples = [
  { name: 'Hamburguesa', detail: 'Ingredientes y extras', category: 'Hamburguesas', groups: () => [
    group('¿Qué le dejamos?', ['Lechuga', 'Tomate', 'Cebolla'], 'included'),
    group('¿Querés agregar algo?', ['Cheddar', 'Panceta']),
  ] },
  { name: 'Pizza', detail: 'Tamaños y agregados', category: 'Pizzas', sizes: ['Mediana', 'Grande'],
    groups: () => [group('¿Qué le agregamos?', ['Extra de queso', 'Aceitunas'])] },
  { name: 'Combo', detail: 'Guarnición y bebida', category: 'Combos', groups: () => [
    group('Elegí tu guarnición', ['Papas fritas', 'Ensalada'], 'one'),
    group('Elegí tu bebida', ['Agua', 'Gaseosa'], 'one'),
  ] },
  { name: 'Otro producto', detail: 'Empezar desde cero', groups: () => [] },
];

const duplicate = rows => new Set(rows.map(r => r.nombre.trim().toLowerCase())).size !== rows.length;
export function groupError(groups) {
  for (const g of groups) {
    if (!g.nombre.trim()) return 'Escribí la pregunta que verá el cliente.';
    const rows = g.ingredientes;
    if (!rows.length || rows.some(r => !r.nombre.trim())) return 'Completá las opciones de “' + g.nombre + '” o quitá la pregunta.';
    if (duplicate(rows)) return 'Hay opciones repetidas en “' + g.nombre + '”.';
    if (rows.some(r => !Number.isFinite(Number(r.extra)) || Number(r.extra) < 0)) return 'Revisá los precios adicionales de “' + g.nombre + '”.';
    if (g.min > rows.length || (g.max && rows.filter(r => r.on).length > g.max)) return 'Revisá cuántas opciones están incluidas en “' + g.nombre + '”.';
  }
  return '';
}

function Question({ value: g, change, remove }) {
  const rule = g.min === 1 && g.max === 1 ? 'one' : !g.min && !g.max ? 'many' : 'custom';
  const rows = g.ingredientes;
  const update = (index, patch) => change({ ingredientes: rows.map((r, i) => i === index ? { ...r, ...patch } : r) });
  return <section className="pg-card">
    <label>Pregunta para el cliente
      <input value={g.nombre} placeholder="Ej. Elegí tu salsa" onChange={e => change({ nombre: e.target.value })} />
    </label>
    <label>¿Cuántas puede elegir?
      <select value={rule} onChange={e => {
        const one = e.target.value === 'one';
        change({ min: one ? 1 : null, max: one ? 1 : null });
      }}>
        {rule === 'custom' && <option value="custom">Límites actuales · de {g.min || 0} a {g.max || 'sin límite'}</option>}
        <option value="one">Tiene que elegir una</option>
        <option value="many">Puede elegir varias o ninguna</option>
      </select>
    </label>
    {rows.map((r, i) => <div className="pg-option" key={r.id}>
      <label>Opción {i + 1}<input value={r.nombre} onChange={e => update(i, { nombre: e.target.value })} /></label>
      <label>Adicional<input type="number" min="0" placeholder="0" value={r.extra} onChange={e => update(i, { extra: e.target.value })} /></label>
      <button type="button" aria-label={'Quitar opción ' + (r.nombre || i + 1)} onClick={() => change({ ingredientes: rows.filter(x => x !== r) })}>×</button>
      <select aria-label={'Cómo se incluye ' + r.nombre} value={!r.removable ? 'fixed' : r.on ? 'included' : 'optional'}
        onChange={e => update(i, { removable: e.target.value !== 'fixed', on: e.target.value !== 'optional' })}>
        <option value="optional">El cliente la agrega</option>
        <option value="included">Viene incluida y se puede quitar</option>
        <option value="fixed">Siempre incluida</option>
      </select>
      {r.on && Number(r.extra) > 0 && <small>Este adicional se cobra desde el inicio.</small>}
    </div>)}
    <div className="pg-actions">
      <button type="button" onClick={() => change({ ingredientes: [...rows, option()] })}>+ Opción</button>
      <button type="button" onClick={remove}>Quitar pregunta</button>
    </div>
  </section>;
}

function Preview({ form, groups, commerce, units }) {
  const [size, setSize] = useState(0);
  const [picked, setPicked] = useState(() => groups.flatMap(g => g.ingredientes.filter(r => r.on).map(r => r.id)));
  const price = value => formatCommercePrice(value, commerce);
  const total = Number(units[size]?.precio || form.precio) + groups.flatMap(g => g.ingredientes)
    .reduce((sum, r) => sum + (picked.includes(r.id) ? Number(r.extra) : 0), 0);
  return <section className="pg-card">
    <small>{form.cat}</small>
    <h3>{form.nombre}</h3>
    {units.length > 0 && <label>Tamaño<select value={size} onChange={e => setSize(Number(e.target.value))}>
      {units.map((u, i) => <option key={i} value={i}>{u.nombre} · {price(u.precio)}</option>)}
    </select></label>}
    {groups.map(g => {
      const ids = g.ingredientes.map(r => r.id);
      const count = picked.filter(id => ids.includes(id)).length;
      return <fieldset key={g.id}><legend>{g.nombre}</legend>
        <small>{g.min === 1 && g.max === 1 ? 'Elegí una' : g.min || g.max ? 'Mínimo ' + (g.min || 0) + ' · máximo ' + (g.max || 'sin límite') : 'Opcional'}</small>
        {g.ingredientes.map(r => <label className="pg-pick" key={r.id}>
          <input type={g.max === 1 && g.min === 1 ? 'radio' : 'checkbox'} name={g.id} checked={picked.includes(r.id)}
            disabled={!r.removable || (!picked.includes(r.id) && !!g.max && count >= g.max && (g.max !== 1 || g.ingredientes.some(x => !x.removable)))}
            onChange={e => setPicked(e.target.checked ? [...picked.filter(id => g.max !== 1 || !ids.includes(id)), r.id] : picked.filter(id => id !== r.id))} />
          {r.nombre}{Number(r.extra) > 0 && '  + ' + price(r.extra)}
        </label>)}
      </fieldset>;
    })}
    <strong aria-live="polite">Total de ejemplo · {price(total)}</strong>
  </section>;
}

export default function ProductGuide({ form, setForm, commerce, categories, isEdit, originalGroups, exit, save, buildUnits }) {
  const first = isEdit ? 2 : 0;
  const [step, setStep] = useState(form.guideGroups ? 2 : first);
  const [error, setError] = useState('');
  const groups = form.guideGroups ?? originalGroups;
  const patch = changes => setForm(prev => ({ ...prev, ...changes }));
  const sizes = form.variantes || [];
  const units = getItemUnidadesActivas({ ...form, unidades: buildUnits(form) });
  function go(next) {
    setStep(next);
    setError('');
    requestAnimationFrame(() => document.querySelector('.pg h2')?.focus());
  }
  function next() {
    if (step === 1) {
      if (!form.nombre.trim() || !form.cat.trim()) return setError('Completá el nombre y la categoría.');
      if (sizes.length ? units.length !== sizes.length || duplicate(sizes) : !(Math.round(Number(form.precio)) > 0))
        return setError('Usá nombres de tamaño distintos y completá cada precio con un valor mayor a cero.');
    }
    if (step === 2 && groupError(groups)) return setError(groupError(groups));
    if (step === 3) return save();
    if (step === 1 && sizes.length) patch({ precio: sizes[0].precio });
    go(step + 1);
  }
  const titles = ['¿Qué vas a vender?', '¿Cómo se llama y cuánto cuesta?', '¿Qué puede elegir el cliente?', 'Probá un pedido'];
  return <div className="pg">
    <small>Paso {step - first + 1} de {4 - first} · {isEdit ? 'Composición' : 'Armado guiado'}</small>
    <progress value={step - first + 1} max={4 - first} />
    <h2 tabIndex={-1}>{titles[step]}</h2>
    {step === 0 && <>
      <p>Elegí un ejemplo para empezar. Podés cambiar cada opción antes de guardar.</p>
      <div className="pg-templates">{examples.map(example => <button type="button" key={example.name} onClick={() => {
        if (form.guideGroups && !window.confirm("¿Reemplazar las preguntas y los tamaños del borrador por este ejemplo?")) return;
        const variants = !form.guideGroups && sizes.length ? sizes : (example.sizes || []).map((nombre, i) => ({ nombre, precio: i ? '' : form.precio }));
        patch({ nombre: form.nombre || example.name, cat: form.cat || example.category || '', variantes: variants,
          guideGroups: example.groups() });
        go(1);
      }}><b>{example.name}</b><small>{example.detail}</small></button>)}</div>
    </>}
    {step === 1 && <>
      <label>Nombre del producto<input value={form.nombre} onChange={e => patch({ nombre: e.target.value })} /></label>
      <label>Categoría<input list="pg-categories" value={form.cat} onChange={e => patch({ cat: e.target.value })} /></label>
      <datalist id="pg-categories">{categories.map(c => <option key={c}>{c}</option>)}</datalist>
      {!sizes.length && <label>Precio<input type="number" min="1" value={form.precio} onChange={e => patch({ precio: e.target.value })} /></label>}
      {sizes.map((v, i) => <div key={i} className="pg-option">
        {['nombre', 'precio'].map(key => <label key={key}>{key === 'nombre' ? 'Tamaño' : 'Precio'} {i + 1}
          <input type={key === 'precio' ? 'number' : 'text'} value={v[key]} onChange={e => patch({ variantes: sizes.map((x, n) => n === i ? { ...x, [key]: e.target.value } : x) })} />
        </label>)}
        <button type="button" aria-label={'Quitar tamaño ' + (i + 1)} onClick={() => patch({ variantes: sizes.filter(x => x !== v) })}>×</button>
      </div>)}
      <button type="button" onClick={() => patch({ variantes: [...sizes, { nombre: '', precio: sizes.length ? '' : form.precio }] })}>+ Agregar tamaño</button>
    </>}
    {step === 2 && <>
      <p>Por ejemplo, preguntá qué guarnición quiere. Dejá el adicional en cero si ya está incluido en el precio.</p>
      {groups.map((g, i) => <Question key={g.id} value={g}
        change={changes => patch({ guideGroups: groups.map((x, n) => i === n ? { ...x, ...changes } : x) })}
        remove={() => patch({ guideGroups: groups.filter(x => x !== g) })} />)}
      <button type="button" onClick={() => patch({ guideGroups: [...groups, group('', [''])] })}>+ Agregar pregunta</button>
    </>}
    {step === 3 && <>
      <p>Probá las opciones y revisá el precio. Tus elecciones de prueba no cambian el menú.</p>
      <Preview form={form} commerce={commerce} units={units} groups={groups} />
    </>}
    {error && <strong role="alert">{error}</strong>}
    <div className="pg-actions">
      <button type="button" onClick={exit}>Volver al editor</button>
      {step > first && <button type="button" onClick={() => go(step - 1)}>Atrás</button>}
      {step > 0 && <button type="button" className="pg-primary" onClick={next}>{step === 3 ? 'Guardar producto' : 'Continuar'}</button>}
    </div>
  </div>;
}
