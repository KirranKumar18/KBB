import React from 'react';
import Icon from '../web/WebIcon';
import { calendarDays, useOverview } from './useOverview';
import { getCaseProductConfig } from '../constants/cases';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';

export default function DashboardScreen({ navigation }: any) {
  const { stock, sales, state, refresh } = useOverview('overview');
  const dates = calendarDays(7);
  const days = dates.map(date => ({ date, amount: sales.filter(row => row.date === date).reduce((sum, row) => sum + row.revenue, 0) }));
  const total = days.reduce((sum, day) => sum + day.amount, 0);
  const max = Math.max(...days.map(day => day.amount), 1);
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
        <section className="kb-panel"><div className="kb-panel-title"><h2>Sales this week</h2><small>Last 7 days</small></div>
          {loading ? <div className="kb-no-chart" role="status">Loading sales…</div> : <>
            <div className="kb-amount">{formatCurrency(total).replace(/\.00$/, '')}<small>Total recorded sales</small></div>
            {total > 0 ? <>
              <div className="kb-bars" role="img" aria-label={days.map(day => `${day.date}: ${formatCurrency(day.amount)}`).join(', ')}>
                {days.map(day => <div className="kb-bar-slot" key={day.date} title={formatCurrency(day.amount)}><div className="kb-bar" style={{ height: `${Math.max(1, day.amount / max * 100)}%` }} /></div>)}
              </div><div className="kb-chart-labels">{days.map(day => <span key={day.date}>{new Date(day.date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span>)}</div>
            </> : <div className="kb-no-chart"><Icon name="chart-bar" size={38} /><span>No sales recorded in this period.<br />Daily sales will appear here.</span></div>}
            <button className="kb-text-button" onClick={() => navigation.navigate('SalesTrend')}>View sales by product<Icon name="arrow-right" size={17} /></button>
          </>}
        </section>
        <section className="kb-panel"><h2>Stock at a glance</h2>
          {loading ? <div className="kb-no-chart" role="status">Loading stock…</div> : <>
            <div className="kb-stock-metric"><Icon name="package-variant-closed" size={26} /><div><strong>{formatNumber(cases)}</strong><span>Full cases available</span></div></div>
            <div className="kb-stock-metric"><Icon name="clipboard-alert-outline" size={26} color={low ? 'var(--warning)' : 'var(--muted)'} /><div><strong>{formatNumber(low)}</strong><span>Low or out-of-stock items</span></div></div>
            <p>Stock details and raw materials are available in Inventory.</p>
            <button className="kb-text-button" onClick={() => navigation.navigate('Products')}>Open inventory<Icon name="arrow-right" size={17} /></button>
          </>}
        </section>
      </div>
      <div className="kb-overview-bottom"><div><h2>Everything has its place.</h2><p>Find purchases, production, collections and reports in All features.</p></div>
        <button className="kb-button" onClick={() => navigation.navigate('Features')}><Icon name="view-grid-outline" size={19} />All features</button>
      </div>
    </>}
  </div>;
}
