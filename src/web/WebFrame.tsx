import React from 'react';
import Icon from './WebIcon';
import Brand from '../components/Brand';
import { destinations, isDestination } from '../navigation/destinations';
import { useTheme } from '../theme';
import './web.css';

export function WebTheme({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const vars = {
    '--canvas': colors.background, '--surface': colors.surface, '--ink': colors.text,
    '--muted': colors.textSecondary, '--line': colors.borderLight,
    '--blue': isDark ? colors.primaryLight : colors.primary, '--tint': colors.accentLight,
    '--danger': colors.error, '--positive': colors.success, '--warning': colors.warning,
    colorScheme: isDark ? 'dark' : 'light',
  } as React.CSSProperties;
  return <div className="kb-web" style={vars}>{children}</div>;
}

export function WebFrame({ children, navigation, route, title }: any) {
  const home = route.name === 'Dashboard';
  const primary = isDestination(route.name);
  const goBack = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Dashboard');
  const links = destinations.map(item => <button key={item.name} type="button"
    aria-current={route.name === item.name ? 'page' : undefined}
    onClick={() => { if (route.name !== item.name) navigation.popTo(item.name); }}>
    <Icon name={item.icon} size={23} /><span>{item.label}</span>
  </button>);
  return <WebTheme>
    <a className="kb-skip" href={'#content-' + route.key}>Skip to content</a>
    <div className="workspace-shell">
      <aside className="workspace-rail"><Brand /><nav aria-label="Main navigation">{links}</nav></aside>
      <div className="workspace-body">
        <header className="workspace-header">
          {!primary && <button type="button" className="kb-icon" aria-label="Go back" onClick={goBack}><Icon name="arrow-left" size={22} /></button>}
          {home ? <div className="workspace-brand"><Brand /></div> : <h1>{title}</h1>}
          {home && <button type="button" className="kb-icon workspace-settings" aria-label="Settings" onClick={() => navigation.navigate('Settings')}><Icon name="cog-outline" size={21} /></button>}
        </header>
        <main id={'content-' + route.key} tabIndex={-1} className="workspace-content"><div className="kb-screen">{children}</div></main>
        {primary && <nav className="workspace-dock" aria-label="Main navigation">{links}</nav>}
      </div>
    </div>
  </WebTheme>;
}

export function WebAuthFrame({ children }: { children: React.ReactNode }) {
  return <WebTheme><main className="workspace-signin">{children}</main></WebTheme>;
}
