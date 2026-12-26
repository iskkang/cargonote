import { toDisplayId } from '../auth/loginId';
import { useEffect, useState } from 'react';
import { getAdminRepo } from './repoFactory';
import type { AdminRepo } from './repo';
import { WorkOrderBoard } from './WorkOrderBoard';
import { CreateWorkOrder } from './CreateWorkOrder';
import { ReviewPanel } from './ReviewPanel';
import { CustomerManager } from './CustomerManager';
import { ReportsList } from './ReportsList';
import { LoadCalculator } from './LoadCalculator';
import type { LoadPlan } from './loadPlan';
import type { FlowKey } from '../domain/flows';
import { SampleShare } from './SampleShare';
import { DeliveryList } from './DeliveryList';
import { MemberList } from './MemberList';
import { DeletedList } from './DeletedList';
import { StockList } from './StockList';
import { AdminSidebar, type AdminView } from './AdminSidebar';
import { WorkOrderPreview, type WorkOrderPreviewData } from './WorkOrderPreview';
import { AdminLangProvider, useT } from './i18n';
import { defaultAuthDeps } from '../auth/session';
import { Card, Button, Brand } from '../ui/kit';
import { ConfirmProvider, ToastProvider } from '../ui/overlays';
import { C, FONT } from '../ui/tokens';

function AdminConsoleInner({ repo }: { repo: AdminRepo }) {
  const t = useT();
  const [view, setView] = useState<AdminView>('home');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [preview, setPreview] = useState<WorkOrderPreviewData | null>(null);
  const [loadPlan, setLoadPlan] = useState<LoadPlan | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [company, setCompany] = useState<string | null | undefined>();

  useEffect(() => {
    defaultAuthDeps.getSession().then((s) => setEmail(s?.user?.email ? toDisplayId(s.user.email) : null)).catch(() => {});
  }, []);

  useEffect(() => { repo.getCompanyName().then(setCompany).catch(() => {}); }, [repo]);

  const [newKind, setNewKind] = useState<FlowKey | undefined>();
  function startNew() { setNewKind(view === 'import' ? 'import_fcl' : view === 'delivery' ? 'delivery' : undefined); select('new'); }
  function select(v: AdminView) { setView(v); setSelectedId(null); setReportId(null); setNavOpen(false); }

  const isBoard = view === 'home' || view === 'export' || view === 'import' || view === 'stock' || view === 'delivery';
  const inDetail = (isBoard && !!selectedId) || (view === 'reports' && !!reportId);
  const title = inDetail ? (isBoard ? t.titles.review : t.titles.report)
    : view === 'load' ? t.load.title
    : t.titles[view as 'home' | 'new' | 'export' | 'import' | 'stock' | 'delivery' | 'customers' | 'reports' | 'deleted' | 'members'];
  const sub = inDetail ? '' : view === 'load' ? t.load.sub : (t.subs[view as keyof typeof t.subs] ?? '');
  const showNew = isBoard && !inDetail;

  // 会社に所属していないアカウントには、空の一覧ではなく理由を見せる。
  if (company === null) return (
    <main style={sx.noCompany}>
      <Brand />
      <Card style={{ width: '100%', maxWidth: 420, padding: 28 }}>
        <h1 style={{ fontSize: 20, color: C.navy, margin: '0 0 8px' }}>{t.noCompany.title}</h1>
        <p style={{ color: C.text, fontSize: 14, lineHeight: 1.7, margin: '0 0 18px' }}>{t.noCompany.text}{email && <><br />{email}</>}</p>
        <Button variant="ghost" onClick={() => defaultAuthDeps.signOut()}>{t.signOut}</Button>
      </Card>
    </main>
  );

  return (
    <div className="cn-admin-shell" style={{ background: `${C.page1}`, fontFamily: FONT.sans }}>
      <AdminSidebar view={view} onSelect={select} email={email} company={company} onSignOut={() => defaultAuthDeps.signOut()} open={navOpen} onClose={() => setNavOpen(false)} />
      <div className={`cn-scrim${navOpen ? ' cn-open' : ''}`} onClick={() => setNavOpen(false)} />

      <div style={{ flex: 1, minWidth: 0, overflow: 'auto' }}>
        <div className="cn-topbar">
          <button type="button" aria-label={t.menu} onClick={() => setNavOpen(true)} style={sx.hamb}>☰</button>
          <Brand />
          <span style={{ width: 30 }} />
        </div>

        <main className="cn-main" style={{ maxWidth: 1180, margin: '0 auto', padding: '24px 32px 40px' }}>
          <header style={sx.appbar}>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: 22, color: C.navy, margin: 0 }}>{title}</h1>
              {sub && <p style={sx.sub}>{sub}</p>}
            </div>
            {showNew && <div className="cn-head-new"><Button onClick={startNew}>{t.newJob}</Button></div>}
          </header>

          {view === 'new' && (
            <div className="cn-split">
              <Card><CreateWorkOrder repo={repo} onPreviewChange={setPreview}
                plan={loadPlan} onClearPlan={() => setLoadPlan(null)}
                onManageCustomers={() => setView('customers')}
                defaultFlow={newKind}
                onDone={() => select('home')}
                onCreated={() => { setRefreshKey((k) => k + 1); setLoadPlan(null); }} /></Card>
              <WorkOrderPreview data={preview ?? { customerName: '', route: null, carrier: null, containerNos: [], requiredCount: 0, slotKeys: [], bookingNo: '', vessel: '', cutDate: '', cargo: '', flow: null }} />
            </div>
          )}

          {isBoard && (selectedId
            ? <ReviewPanel workOrderId={selectedId} repo={repo} onBack={() => { setSelectedId(null); setRefreshKey((k) => k + 1); }} />
            : view === 'stock' ? <StockList repo={repo} onSelect={setSelectedId} />
            : view === 'delivery' ? <DeliveryList repo={repo} onSelect={setSelectedId} />
            : <div style={{ marginTop: 4 }}><WorkOrderBoard key={`${view}-${refreshKey}`} repo={repo} onSelect={setSelectedId} onNew={startNew}
                onLate={view === 'home' ? () => select('delivery') : undefined} openOnly={view === 'home'} group={view === 'home' ? undefined : view} /></div>
          )}

          {view === 'load' && <div style={{ marginTop: 4 }}><LoadCalculator onCreateJob={(p) => { setLoadPlan(p); setNewKind('vanning'); select('new'); }} /></div>}

          {view === 'sample' && <SampleShare />}

          {view === 'members' && <MemberList repo={repo} />}

          {view === 'deleted' && <DeletedList repo={repo} />}

          {view === 'customers' && <div style={{ marginTop: 4 }}><CustomerManager repo={repo} /></div>}

          {view === 'reports' && (
            <div style={{ marginTop: 4 }}>
              {reportId
                ? <ReviewPanel workOrderId={reportId} repo={repo} startAsReport backLabel={t.nav.reports} onBack={() => setReportId(null)} />
                : <ReportsList repo={repo} onSelect={setReportId} />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export function AdminConsole({ repo = getAdminRepo() }: { repo?: AdminRepo } = {}) {
  return (
    <AdminLangProvider>
      <ConfirmProvider>
        <ToastProvider>
          <AdminConsoleInner repo={repo} />
        </ToastProvider>
      </ConfirmProvider>
    </AdminLangProvider>
  );
}

const sx = {
  appbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 20, flexWrap: 'wrap' as const } as const,
  sub: { color: C.text, fontSize: 14, margin: '4px 0 0' } as const,
  noCompany: { minHeight: '100vh', background: C.page1, fontFamily: FONT.sans, display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 20, padding: '12vh 20px 40px' } as const,
  hamb: { border: 0, background: 'transparent', fontSize: 22, lineHeight: 1, color: C.navy, cursor: 'pointer', padding: 4 } as const,
};
