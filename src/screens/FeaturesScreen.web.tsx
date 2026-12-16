import React, { useState } from 'react';
import Icon from '../web/WebIcon';
import { availableGroups } from '../navigation/features';
import { useAuthStore } from '../store/useAuthStore';

export default function FeaturesScreen({ navigation }: any) {
  const boss = useAuthStore(state => state.isBoss());
  const [search, setSearch] = useState('');
  const groups = availableGroups(boss).map(group => ({ ...group, items: group.items.filter(item => item.title.toLowerCase().includes(search.toLowerCase())) })).filter(group => group.items.length);
  return <div className="kb-scroll"><div className="kb-toolbar"><p>Choose what you’d like to do.</p><label className="kb-search"><Icon name="magnify" size={20} /><input aria-label="Find a feature" placeholder="Find a feature" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
    <div className="kb-features-grid">{groups.map(group => <section className="kb-feature-group" key={group.title}><h2>{group.title}</h2><div className="kb-feature-links">{group.items.map(item => <button className="kb-feature-link" key={item.name} onClick={() => navigation.navigate(item.name)}><Icon name={item.icon} size={21} /><span>{item.title}</span><Icon name="chevron-right" size={18} /></button>)}</div></section>)}</div>
    {groups.length === 0 && <div className="kb-empty" role="status">No matching features. Try another name.</div>}
  </div>;
}
