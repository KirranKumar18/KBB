import ProductionReminders from '../components/ProductionReminders';
import AnimatedNumber from '../components/AnimatedNumber';
import React from 'react';
import Icon from '../web/WebIcon';
import { useOverview } from './useOverview';
import { getCaseProductConfig } from '../constants/cases';
import { formatNumber } from '../utils/formatCurrency';
export default function DashboardScreen({ navigation }: any) {
  const { stock, state, refresh } = useOverview('stock');
  const cases = stock.reduce((sum, row) => {
    const product = getCaseProductConfig(row.preform_name);
    return sum + (product ? Math.floor(Math.max(0, row.current_stock) / product.bottlesPerCase) : 0);
  }, 0);
  const low = stock.filter(row => row.current_stock <= row.low_stock_threshold).length;
  const loading = state === 'loading';
  return <div className="kb-scroll">
    <div className="kb-page-intro"><div><h1>Business overview</h1><p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      <button className="kb-button secondary" onClick={refresh} disabled={loading || state === 'refreshing'}><Icon name="refresh" size={18} />{state === 'refreshing' ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    {state === 'error' ? <div className="kb-panel" role="alert"><h2>Overview couldn’t be loaded</h2><p>Check your connection and try again.</p><button className="kb-text-button" onClick={refresh}>Try again</button></div> : <>
      <div className="kb-overview-grid" aria-busy={loading}>
        <section className="kb-panel"><div className="kb-panel-title"><h2>Reminders and alerts</h2><Icon name="bell-outline" size={22} /></div>
          <ProductionReminders navigation={navigation} lowStock={loading ? 0 : low} />
        </section>
        <section className="kb-panel"><h2>Stock at a glance</h2>
          {loading ? <div className="kb-no-chart" role="status">Loading stock…</div> : <>
            <div className="kb-stock-metric"><Icon name="package-variant-closed" size={26} /><div><strong><AnimatedNumber value={cases} format={formatNumber} /></strong><span>Full cases available</span></div></div>
            <div className="kb-stock-metric"><Icon name="clipboard-alert-outline" size={26} color={low ? 'var(--warning)' : 'var(--muted)'} /><div><strong><AnimatedNumber value={low} format={formatNumber} /></strong><span>Low or out-of-stock items</span></div></div>
            <p>Stock details and raw materials are available in Inventory.</p>
            <button className="kb-text-button" onClick={() => navigation.navigate('Products')}>Open inventory<Icon name="arrow-right" size={17} /></button>
          </>}
        </section>
      </div>
      <div className="kb-overview-bottom"><div><h2>Everything has its place.</h2><p>Find purchases, production, collections and reports in All features.</p></div>
      </div>
    </>}
  </div>;
}
