import React from 'react';
import { calendarDays, useOverview } from './useOverview';
import { CASE_PRODUCTS, getCaseProductConfig } from '../constants/cases';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import Icon from '../web/WebIcon';

const strokes = ['#397DDA', '#159988', '#A17AD6', '#CF8132'];

export default function SalesTrendScreen() {
  const { sales, state, refresh } = useOverview('sales');
  const dates = calendarDays(30);
  const series = CASE_PRODUCTS.map((product, index) => {
    const rows = sales.filter(row => getCaseProductConfig(row.preform_name)?.key === product.key && dates.includes(row.date));
    const values = dates.map(date => rows.filter(row => row.date === date).reduce((sum, row) => sum + row.total / product.bottlesPerCase, 0));
    return { name: product.volumeLabel, color: strokes[index], values, cases: values.reduce((sum, n) => sum + n, 0), revenue: rows.reduce((sum, row) => sum + row.revenue, 0) };
  });
  const max = Math.max(1, Math.ceil(Math.max(...series.flatMap(item => item.values))));
  const total = series.reduce((sum, item) => sum + item.revenue, 0);
  return <div className="kb-scroll">
    <div className="kb-toolbar"><p>Daily bottle sales in cases. Last 30 days.</p><button className="kb-button secondary" onClick={refresh} disabled={state === 'refreshing'}><Icon name="refresh" size={18} />Refresh</button></div>
    {state === 'error' ? <div className="kb-empty" role="alert">Sales couldn’t be loaded.<br /><button className="kb-text-button" onClick={refresh}>Try again</button></div> : state === 'loading' ? <div className="kb-empty" role="status">Loading sales…</div> : <>
      <section className="kb-panel"><div className="kb-panel-title"><h2>Cases sold per day</h2><div className="kb-legend">{series.map(item => <span key={item.name}><i style={{ background: item.color }} />{item.name}</span>)}</div></div>
        <div className="kb-trend-summary"><strong>{formatCurrency(total)}</strong><span>Recorded sales</span></div>
        {series.some(item => item.cases > 0) ? <>
          <svg className="kb-trend-chart" viewBox="0 0 1000 240" preserveAspectRatio="none" role="img" aria-label="Cases sold per day for each bottle size. Totals are listed below.">
            {[0, 1, 2].map(index => <g key={index}><line x1="42" x2="995" y1={12 + index * 100} y2={12 + index * 100} stroke="var(--line)" /><text x="0" y={17 + index * 100} fill="var(--muted)" fontSize="11">{(max * (2 - index) / 2).toLocaleString('en-IN')}</text></g>)}
            {series.filter(item => item.cases > 0).map(item => <path key={item.name} d={item.values.map((n, i) => `${i ? 'L' : 'M'} ${42 + i / 29 * 950},${212 - n / max * 200}`).join(' ')} stroke={item.color} strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke" />)}
          </svg><div className="kb-chart-labels">{[0, 14, 29].map(i => <span key={i}>{formatDate(dates[i])}</span>)}</div>
        </> : <div className="kb-no-chart"><Icon name="chart-line" size={35} /><span>No bottle sales in this period.</span></div>}
      </section>
      <div className="kb-table-wrap kb-trend-table"><table className="kb-table"><thead><tr><th>Bottle size</th><th>Cases sold</th><th>Sales</th></tr></thead><tbody>{series.map(item => <tr key={item.name}><td data-label="Bottle size"><strong>{item.name}</strong></td><td data-label="Cases sold">{item.cases.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td><td data-label="Sales"><strong>{formatCurrency(item.revenue)}</strong></td></tr>)}</tbody></table></div>
    </>}
  </div>;
}
