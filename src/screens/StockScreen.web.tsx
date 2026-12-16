import { useAuthStore } from '../store/useAuthStore';
import AnimatedNumber from '../components/AnimatedNumber';
import React, { useState } from 'react';
import Icon from '../web/WebIcon';
import { getCaseProductConfig } from '../constants/cases';
import { useOverview } from './useOverview';

export default function StockScreen({ route, navigation }: any) {
  const { stock, state, refresh } = useOverview('stock');
  const [query, setQuery] = useState('');
  const products = route.name === 'Products';
  const boss = useAuthStore(state => state.isBoss());
  const items = stock.filter(row => Boolean(getCaseProductConfig(row.preform_name)) === products && row.preform_name.toLowerCase().includes(query.toLowerCase()));
  return <div className="kb-scroll"><div className="kb-toolbar"><div className="kb-switcher" aria-label="Inventory group"><button aria-pressed={products} onClick={() => navigation.navigate('Products')}>Finished bottles</button><button aria-pressed={!products} onClick={() => navigation.navigate('Materials')}>Raw materials</button></div>
    <label className="kb-search"><Icon name="magnify" size={20} /><input aria-label="Search inventory" placeholder="Search items" value={query} onChange={event => setQuery(event.target.value)} /></label></div>
    <div className="kb-table-wrap"><table className="kb-table"><thead><tr><th>Item</th><th>Available stock</th><th>Status</th>{(products || boss) && <th>{products ? 'Production' : 'Purchase'}</th>}</tr></thead><tbody>
      {state !== 'loading' && state !== 'error' && items.map(item => {
        const product = getCaseProductConfig(item.preform_name);
        const qty = item.current_stock;
        const status = qty <= 0 ? 'Out of stock' : qty <= item.low_stock_threshold ? 'Low stock' : 'In stock';
        return <tr key={item.preform_type_id}><td data-label="Item"><strong>{product?.displayName ?? item.preform_name}</strong>{product && <small>{product.bottlesPerCase} bottles per case</small>}</td>
          <td data-label="Available stock"><strong><AnimatedNumber value={product && qty >= 0 ? Math.floor(qty / product.bottlesPerCase) : qty} /> {product && qty >= 0 ? 'cases' : product ? 'bottles' : item.unit_label || 'units'}</strong>{product && <small>{qty.toLocaleString('en-IN')} bottles in total</small>}</td>
          <td data-label="Status"><span className="kb-status" style={{ color: qty <= 0 ? 'var(--danger)' : qty <= item.low_stock_threshold ? 'var(--warning)' : 'var(--positive)' }}>{status}</span></td>
          {!products && boss && <td data-label="Purchase"><button className="kb-text-button" onClick={() => navigation.navigate('AddPurchase', { preformTypeId: item.preform_type_id, materialName: item.preform_name })}>Add purchase<Icon name="plus" size={16} /></button></td>}
          {products && <td data-label="Production"><button className="kb-text-button" onClick={() => navigation.navigate('AddCase', { initialProductKey: product?.key })}>Convert to cases<Icon name="arrow-right" size={16} /></button></td>}
        </tr>;
      })}
    </tbody></table>
      {state === 'loading' && <div className="kb-empty" role="status">Loading inventory…</div>}
      {state === 'error' && <div className="kb-empty" role="alert">Inventory couldn’t be loaded.<br /><button className="kb-text-button" onClick={refresh}>Try again</button></div>}
      {state === 'ready' && !items.length && <div className="kb-empty" role="status">{query ? 'No items match your search.' : 'No stock items in this group.'}</div>}
    </div><button className="kb-text-button" disabled={state === 'refreshing'} onClick={refresh}><Icon name="refresh" size={17} />{state === 'refreshing' ? 'Refreshing…' : 'Refresh stock'}</button>
  </div>;
}
