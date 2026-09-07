import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Landing from './Landing';
import './index.css';

const catalog = window.location.pathname.startsWith('/funciones');
function Marketing() {
  const [plans, setPlans] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    fetch('/api/public/subscription-plans', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('plans'); return response.json(); })
      .then(result => { if (Array.isArray(result.data)) setPlans(Object.fromEntries(result.data.map(plan => [plan.id, { ...plan, name: plan.id === 'pedidos' ? 'Menú online' : 'Menú online + mesas' }]))); })
      .catch(() => {}).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);
  return <Landing catalog={catalog} subscriptionPlans={plans} />;
}
createRoot(document.getElementById('root')).render(<Marketing />);
