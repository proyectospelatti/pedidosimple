import { SOUTH_AMERICA, commerceLocation } from '../lib/commerceTime';
import { COUNTRY_CURRENCIES } from '../lib/commerceCurrency';

export default function CommerceLocationFields({ value, onChange }) {
  const location = commerceLocation(value);
  const country = SOUTH_AMERICA.find(([code]) => code === location.pais) || SOUTH_AMERICA[0];
  const defaultCurrency = COUNTRY_CURRENCIES[location.pais] || COUNTRY_CURRENCIES.AR;
  const currentMoneda = value?.moneda || defaultCurrency.code;

  return <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))' }}>
    <label style={{ display: 'grid', gap: 6 }}>
      <span>País del comercio</span>
      <select
        style={{ width: '100%', minHeight: 44 }}
        value={location.pais}
        onChange={e => {
          const nextLoc = commerceLocation({ pais: e.target.value });
          const nextCurr = COUNTRY_CURRENCIES[nextLoc.pais] || COUNTRY_CURRENCIES.AR;
          onChange({ ...nextLoc, moneda: value?.moneda === 'USD' ? 'USD' : nextCurr.code });
        }}
      >
        {SOUTH_AMERICA.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </label>
    <label style={{ display: 'grid', gap: 6 }}>
      <span>Zona horaria / región</span>
      <select
        style={{ width: '100%', minHeight: 44 }}
        value={location.zonaHoraria}
        onChange={e => onChange({ ...location, moneda: currentMoneda, zonaHoraria: e.target.value })}
      >
        {country[2].map(([zone, name]) => <option key={zone} value={zone}>{name}</option>)}
      </select>
      <small>Los horarios se interpretan en la hora local de tu comercio.</small>
    </label>
    <label style={{ display: 'grid', gap: 6 }}>
      <span>Moneda de precios</span>
      <select
        style={{ width: '100%', minHeight: 44 }}
        value={currentMoneda}
        onChange={e => onChange({ ...location, moneda: e.target.value })}
      >
        <option value={defaultCurrency.code}>{defaultCurrency.code} ({defaultCurrency.symbol}) - Moneda local</option>
        {defaultCurrency.code !== 'USD' && <option value="USD">USD (US$) - Dólares</option>}
      </select>
      <small>Símbolo mostrado a los clientes en catálogo y pedidos.</small>
    </label>
  </div>;
}

