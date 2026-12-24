import { Card } from '../ui/kit';
import { useT } from './i18n';
import { SlotDiagram } from '../ui/SlotDiagram';
import { slotLabel } from '../domain/slotText';
import { shortDate } from '../domain/cut';
import { slotStage, type Flow } from '../domain/flows';
import { C, FONT } from '../ui/tokens';

export interface WorkOrderPreviewData {
  customerName: string;
  route: string | null;
  carrier: string | null;
  containerNos: string[];
  requiredCount: number;
  slotKeys: string[]; bookingNo: string; vessel: string; cutDate: string; cargo: string; flow: Flow | null;
}

export function WorkOrderPreview({ data }: { data: WorkOrderPreviewData }) {
  const t = useT();
  const firstNo = data.containerNos[0] || '番号';
  const extra = data.containerNos.length > 1 ? ` ほか${data.containerNos.length - 1}件` : '';
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <div style={sx.header}>{t.preview.head}</div>
      <div style={{ padding: 18 }}>
        <div style={sx.plate}>
          <div style={sx.plateNo}>{firstNo}{extra}</div>
        </div>
        <Row label={t.preview.type} value={data.flow ? data.flow.label : '—'} />
        <Row label={t.preview.customer} value={data.customerName || '—'} />
        {data.carrier && <Row label={t.preview.carrier} value={data.carrier} />}
        {data.cargo && <Row label="貨物" value={data.cargo} />}
        {data.bookingNo && data.flow && <Row label={data.flow.reference} value={data.bookingNo} />}
        {data.vessel && data.flow?.carrier && <Row label={data.flow.carrier} value={data.vessel} />}
        {data.cutDate && data.flow && <Row label={data.flow.deadline} value={shortDate(data.cutDate)} />}
        <div style={sx.divider} />
        <Row label={t.preview.needPhotos} value={`${data.requiredCount}${t.preview.unit}`} strong />
        {data.flow?.stages.map((st) => (
          <div key={st.key} style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{st.label}</div>
            {st.checks.length > 0 && <div style={{ fontSize: 12.5, color: C.text, margin: '3px 0 0' }}>{st.checks.map((c) => c.label + (c.optional ? '(任意)' : '')).join('、')}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 6 }}>
              {data.slotKeys.filter((k) => slotStage(k) === st.key).map((k) => <div key={k} style={{ background: C.surfaceAlt, padding: 5 }}><SlotDiagram slotKey={k} width="100%" title={slotLabel(k)} /></div>)}
            </div>
          </div>
        ))}
        <div style={sx.hint}>{t.preview.hint}</div>
      </div>
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={sx.row}>
      <span style={sx.rowLabel}>{label}</span>
      <span style={{ ...sx.rowValue, color: strong ? C.tealStrong : C.textStrong, fontWeight: strong ? 800 : 600 }}>{value}</span>
    </div>
  );
}

const sx = {
  header: { background: C.surfaceAlt, color: C.textStrong, fontFamily: FONT.sans, fontSize: 12, fontWeight: 700, padding: '10px 18px' } as const,
  plate: { background: C.surfaceAlt, borderLeft: `4px solid ${C.teal}`, borderRadius: 4, padding: '12px 14px', marginBottom: 16 } as const,
  plateLabel: { fontFamily: FONT.sans, fontSize: 10, letterSpacing: '.12em', color: C.text, marginBottom: 4 } as const,
  plateNo: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 20, letterSpacing: '.06em', color: C.textStrong } as const,
  row: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', fontFamily: FONT.sans } as const,
  rowLabel: { fontSize: 13, color: C.text } as const,
  rowValue: { fontSize: 13, color: C.textStrong, fontWeight: 700 } as const,
  divider: { height: 1, background: C.line, margin: '8px 0' } as const,
  hint: { fontSize: 12, color: C.text, marginTop: 14, lineHeight: 1.6, fontFamily: FONT.sans } as const,
};
