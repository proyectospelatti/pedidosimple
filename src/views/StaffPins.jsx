import { useState } from 'react';
import { canUseDb, manageStaffPin } from '../lib/db';

export default function StaffPins({ comercio, users, setUsers, mesas }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [role, setRole] = useState('delivery');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const people = users.filter(u => Number(u.comercioId) === Number(comercio.id) && String(u.id).startsWith('pin:'));
  const link = r => location.origin + '/' + encodeURIComponent(comercio.slug) + (r === 'mozo' ? '/mozos' : '/delivery');
  async function change(action, user) {
    if (busy) return;
    if (user && !window.confirm((action === 'rotate' ? '¿Renovar' : '¿Desactivar') + ' el PIN de ' + user.nombre + '? Se cerrarán sus sesiones.')) return;
    setBusy(true);
    setError('');
    setIssued(null);
    try {
      const result = await manageStaffPin(comercio.id, user ? { action, role: user.role, id: user.id }
        : { action, role, nombre: nombre.trim(), apellido: apellido.trim() });
      if (!result.data?.person) return setError(result.error?.message || 'No se pudo actualizar el acceso.');
      const { person, pin } = result.data;
      setUsers(old => [...old.filter(u => u.id !== person.id), person]);
      if (pin) setIssued({ person, pin });
      if (!user) { setNombre(''); setApellido(''); }
    } finally { setBusy(false); }
  }
  return <section className="team-pins">
    <h2>PIN personales</h2>
    <p>Cada persona entra desde el enlace de su rol con un PIN de 8 dígitos. No necesita usuario ni contraseña.</p>
    <form onSubmit={e => { e.preventDefault(); change('generate'); }}>
      <label>Nombre<input required maxLength={80} value={nombre} onChange={e => setNombre(e.target.value)} /></label>
      <label>Apellido<input required maxLength={80} value={apellido} onChange={e => setApellido(e.target.value)} /></label>
      <label>Rol<select value={role} onChange={e => setRole(e.target.value)}>
        <option value="delivery">Delivery</option>{mesas && <option value="mozo">Mozo</option>}
      </select></label>
      <button disabled={busy || !canUseDb() || !nombre.trim() || !apellido.trim()}>Generar PIN</button>
    </form>
    {!canUseDb() && <p role="status">Se necesita conexión con el servidor del comercio para generar PIN.</p>}
    {!mesas && <small>El acceso de mozos requiere el plan con mesas y el salón habilitado.</small>}
    {error && <p role="alert">{error}</p>}
    {issued && <div className="team-issued" role="status">
      <b>{issued.person.nombre} · {issued.person.role === 'delivery' ? 'Delivery' : 'Mozo'}</b>
      <output>{issued.pin}</output>
      <span>Compartilo solo con esta persona. Al cerrar, tendrás que renovarlo si lo pierde.</span>
      <a href={link(issued.person.role)} target="_blank" rel="noreferrer">{link(issued.person.role)}</a>
      <button onClick={() => setIssued(null)}>Ocultar PIN</button>
    </div>}
    <h3>Personas del equipo · {people.length}</h3>
    {people.map(person => <div className="team-person" key={person.id}>
      <div><strong>{person.nombre}</strong><small>{person.role === 'mozo' ? 'Mozo' : 'Delivery'} · {person.activo ? 'Activo' : 'Sin acceso'}</small></div>
      <a href={link(person.role)} target="_blank" rel="noreferrer">Enlace de acceso</a>
      <button disabled={busy || (person.role === 'mozo' && !mesas)} onClick={() => change('rotate', person)}>{person.activo ? 'Renovar PIN' : 'Reactivar'}</button>
      {person.activo && <button disabled={busy} onClick={() => change('revoke', person)}>Desactivar</button>}
    </div>)}
  </section>;
}
