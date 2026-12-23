import React from 'react';
import {ArrowLeft, BarChart3, House, Mountain, Plane, Users} from 'lucide-react';

export default function Sidebar({active, onNavigate, onBackToLanding}) {
  const links = [
    ['overview', 'Dashboard', House],
    ['families', 'Families', Users],
    ['totals', 'Totals', BarChart3],
  ];

  return <aside className="sidebar" id="dashboard-nav">
    <a className="sidebar-brand" href="#overview" onClick={() => onNavigate('overview')}>
      <span className="brand-mark" aria-hidden="true"><Mountain size={61}/><Plane size={38}/></span>
      <strong>Casa A<br/> Travel Fund</strong>
      <span className="brand-caption">Savings Ledger</span>
    </a>
    <nav aria-label="Dashboard">
      {links.map(([id, label, Icon]) => <a key={id} href={'#'+id}
        aria-current={active === id ? 'location' : undefined} onClick={() => onNavigate(id)}>
        <Icon size={22} aria-hidden="true"/>{label}
      </a>)}
      <button type="button" onClick={onBackToLanding}>
        <ArrowLeft size={22} aria-hidden="true"/> Log Out
      </button>
    </nav>
  </aside>;
}
