import { Brand, Button } from '../ui/kit';
import { C, FONT } from '../ui/tokens';
import { useT } from './i18n';

export type AdminView = 'home' | 'new' | 'export' | 'import' | 'stock' | 'delivery' | 'load' | 'customers' | 'reports' | 'sample' | 'deleted' | 'members';

const GROUPS: AdminView[][] = [['home', 'export', 'import', 'stock', 'delivery', 'reports'], ['customers', 'load', 'sample', 'members', 'deleted']];

export function AdminSidebar({
  view, onSelect, email, company, onSignOut, open, onClose,
}: {
  view: AdminView; onSelect: (v: AdminView) => void; email?: string | null; company?: string | null; onSignOut: () => void; open?: boolean; onClose?: () => void;
}) {
  const t = useT();
  return (
    <aside className={`cn-sidebar${open ? ' cn-open' : ''}`} style={sx.aside}>
      <div style={{ padding: '18px 16px 8px' }}>
        <Brand />
      </div>
      <nav style={{ padding: '10px 10px', flex: 1 }}>
        <Button onClick={() => { onSelect('new'); onClose?.(); }} style={{ width: '100%', marginBottom: 16 }}>{t.newJob}</Button>
        {GROUPS.map((g, i) => (
          <div key={i} style={i ? sx.group : undefined}>
            {g.map((key) => {
              const active = view === key;
              return (
                <button key={key} type="button" aria-current={active ? 'page' : undefined}
                  onClick={() => { onSelect(key); onClose?.(); }}
                  style={{ ...sx.item, ...(active ? sx.itemOn : {}) }}>{t.nav[key]}</button>
              );
            })}
          </div>
        ))}
      </nav>
      <div style={sx.footer}>
        {company && <div style={sx.company} title={company}>{company}</div>}
        {email && <div style={sx.email} title={email}>{email}</div>}
        <Button variant="ghost" onClick={onSignOut} style={{ width: '100%', fontWeight: 400 }}>{t.signOut}</Button>
      </div>
    </aside>
  );
}

const sx = {
  aside: { width: 212, flexShrink: 0, minHeight: '100vh', background: C.white, borderRight: `1px solid ${C.line}`, display: 'flex', flexDirection: 'column', fontFamily: FONT.sans } as const,
  group: { borderTop: `1px solid ${C.line}`, marginTop: 10, paddingTop: 10 } as const,
  item: { display: 'block', width: '100%', borderTop: 0, borderRight: 0, borderBottom: 0, borderLeft: '4px solid transparent', background: 'transparent', color: C.textStrong, padding: '10px 12px', fontFamily: FONT.sans, fontSize: 14, textAlign: 'left' as const, cursor: 'pointer' } as const,
  itemOn: { borderLeft: `4px solid ${C.teal}`, background: C.surfaceAlt, fontWeight: 700 } as const,
  footer: { padding: '14px 16px', borderTop: `1px solid ${C.line}` } as const,
  company: { fontSize: 13, fontWeight: 700, color: C.navy, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const } as const,
  email: { fontSize: 12, color: C.text, marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const } as const,
};
