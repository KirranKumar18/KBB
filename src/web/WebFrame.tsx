import React, { useEffect, useRef, useState } from 'react';
import Icon from './WebIcon';
import Brand from '../components/Brand';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme';
import './web.css';

export function WebTheme({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const vars = {
    '--canvas': colors.background, '--surface': colors.surface, '--ink': colors.text,
    '--muted': colors.textSecondary, '--line': colors.borderLight,
    '--blue': isDark ? colors.primaryLight : colors.primary,
    '--tint': isDark ? '#192E4E' : '#EBF2FF', '--danger': colors.error,
    '--positive': colors.success, '--warning': colors.warning,
    colorScheme: isDark ? 'dark' : 'light',
  } as React.CSSProperties;
  return <div className="kb-web" style={vars}>{children}</div>;
}

const forms = new Set(['AddSale', 'AddPurchase', 'AddCase', 'StockAdjustment', 'EditSale', 'EditPurchase',
  'StaffAccess', 'ImportInventory', 'NewInvoice', 'Receipt', 'Settings', 'ManageStorage', 'ManagePreformTypes', 'AccountantExport', 'InventoryPlanning', 'ProductionPlan']);

export function WebFrame({ children, navigation, route, title }: any) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  const boss = useAuthStore(state => state.isBoss());
  const { isDark, toggleTheme } = useTheme();
  const links = [
    { name: 'Dashboard', title: 'Overview', icon: 'home-outline' as const },
    { name: 'Features', title: 'All features', icon: 'view-grid-outline' as const },
    { name: 'Products', title: 'Inventory', icon: 'package-variant' as const },
    { name: 'SalesList', title: 'Sales', icon: 'receipt-text-outline' as const },
    ...(boss ? [{ name: 'PurchaseList', title: 'Purchases', icon: 'truck-outline' as const }] : []),
    { name: 'AddCase', title: 'Convert', icon: 'swap-horizontal' as const },
  ];
  const close = () => setOpen(false);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)');
    const resize = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', resize);
    return () => desktop.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    if (!open) {
      if (wasOpen.current) toggle.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    drawer.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key !== 'Tab') return;
      const controls = Array.from(drawer.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => document.removeEventListener('keydown', keyboard);
  }, [open]);
  return <WebTheme>
    <a className="kb-skip" href="#kb-content">Skip to content</a>
    <div className="kb-workspace">
      {open && <button className="kb-scrim" aria-label="Close navigation" onClick={close} tabIndex={-1} />}
      <aside ref={drawer} className={'kb-sidebar' + (open ? ' is-open' : '')} aria-label="Main navigation" role={open ? 'dialog' : undefined} aria-modal={open ? true : undefined}>
        <div className="kb-sidebar-brand"><Brand /><button className="kb-icon kb-drawer-close" onClick={close} aria-label="Close navigation"><Icon name="close" size={22} /></button></div>
        <div className="kb-workspace-name">Inventory & production</div>
        <nav>{links.map(link => {
          const active = link.name === route.name || (link.name === 'Products' && route.name === 'Materials');
          return <button key={link.name} className={'kb-nav-link' + (active ? ' active' : '')}
            aria-current={active ? 'page' : undefined} onClick={() => { navigation.navigate(link.name); setOpen(false); }}>
            <Icon name={link.icon} size={21} /><span>{link.title}</span>
          </button>;
        })}</nav>
        <div className="kb-sidebar-bottom">
          <button className={'kb-nav-link' + (route.name === 'Settings' ? ' active' : '')} onClick={() => navigation.navigate('Settings')}><Icon name="cog-outline" size={21} />Settings</button>
          <div className="kb-account"><span className="kb-avatar">{boss ? 'B' : 'M'}</span><span>{boss ? 'Boss' : 'Manager'}<small>{boss ? 'Full access' : 'Limited access'}</small></span></div>
        </div>
      </aside>
      <div className="kb-main" inert={open}>
        <header className="kb-topbar">
          <div className="kb-topbar-title"><button ref={toggle} className="kb-icon kb-menu" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open}><Icon name="menu" size={23} /></button>
            <span>Workspace</span><span className="kb-slash">/</span><strong>{title}</strong></div>
          <button className="kb-icon" onClick={toggleTheme} aria-label={isDark ? 'Use light theme' : 'Use dark theme'}><Icon name={isDark ? 'white-balance-sunny' : 'weather-night'} size={20} /></button>
        </header>
        <main id="kb-content" tabIndex={-1} className={'kb-content' + (forms.has(route.name) ? ' kb-form-page' : '') + (['AddPurchase', 'AddSale'].includes(route.name) ? ' kb-transaction-page' : '')}>
          {route.name !== 'Dashboard' && <div className="kb-page-heading"><div>
            {route.name !== 'Features' && <button className="kb-text-button kb-back" onClick={() => navigation.reset({ index: 1, routes: [{ name: 'Dashboard' }, { name: 'Features' }] })}><Icon name="arrow-left" size={17} />All features</button>}
            <h1>{title}</h1></div></div>}
          <div className="kb-screen">{children}</div>
        </main>
      </div>
    </div>
    </WebTheme>;
}

export function WebAuthFrame({ children }: { children: React.ReactNode }) {
  return <WebTheme><div className="kb-auth">
    <section className="kb-auth-intro"><Brand /><div><h1>A clearer view of<br />your business.</h1><p>From raw materials to finished cases.<br />Your inventory, production and sales in one place.</p></div><span>KB Beverages · Inventory & production</span></section>
    <section className="kb-auth-form" aria-label="Account access">{children}</section>
  </div></WebTheme>;
}
