import Store from '@mui/icons-material/StorefrontOutlined';
import Schedule from '@mui/icons-material/ScheduleOutlined';
import Team from '@mui/icons-material/PeopleOutline';
import Tables from '@mui/icons-material/TableRestaurantOutlined';
import Delivery from '@mui/icons-material/DeliveryDiningOutlined';
import Payments from '@mui/icons-material/PaymentsOutlined';
import Coupon from '@mui/icons-material/LocalOfferOutlined';
import Receipt from '@mui/icons-material/ReceiptLongOutlined';
import Palette from '@mui/icons-material/PaletteOutlined';
import Options from '@mui/icons-material/TuneOutlined';
import Notifications from '@mui/icons-material/NotificationsNone';
import Account from '@mui/icons-material/AccountCircleOutlined';
import Power from '@mui/icons-material/PowerSettingsNew';
import Chevron from '@mui/icons-material/ChevronRight';
import Search from '@mui/icons-material/Search';

const icons = {
  ajustes: Power, equipo: Team, salon: Tables, comercio: Store, horarios: Schedule,
  apariencia: Palette, delivery: Delivery, pagos: Payments, cupones: Coupon,
  opciones: Options, demoras: Notifications, tickets: Receipt, cuenta: Account,
};

export default function SettingsDirectory({groups, query, onQuery, open, completion, next}) {
  return <nav className="merchant-settings-directory ps-directory" aria-label="Secciones de configuración">
    <header>
      <div>
        <h1>Configuración</h1>
        <h2>{next ? 'Terminá lo esencial para recibir pedidos' : 'Tu configuración esencial está completa'}</h2>
      </div>
      <label>
        <Search />
        <input autoComplete="off" type="search" aria-label="Buscar ajustes" placeholder="Buscar PIN, horarios, tickets…" value={query} onChange={e => onQuery(e.target.value)} />
      </label>
    </header>
    {next && !query && <button className="ps-next" type="button" onClick={() => open(next.section)}>
      <strong>{completion}% completo</strong> {next.label} <Chevron />
    </button>}
    {!groups.length && <p role="status">No encontramos ese ajuste. <button type="button" onClick={() => onQuery('')}>Ver todas las secciones</button></p>}
    {groups.map(({group, sections}) => <section key={group}>
      <h2>{group}</h2>
      <div>{sections.map(section => {
        const Icon = icons[section.id];
        return <button key={section.id} type="button" onClick={() => open(section.id)}
          aria-label={section.label + ' ' + section.detail}>
          <span className="ps-symbol"><Icon /></span>
          <span><strong>{section.label}</strong><small>{section.description}</small></span>
          <Chevron />
        </button>;
      })}</div>
    </section>)}
  </nav>;
}
