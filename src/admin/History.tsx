import { toDisplayId } from '../auth/loginId';
import { useState } from 'react';
import type { AdminRepo, HistoryItem } from './repo';
import { slotLabel } from '../domain/slotText';
import { FREE_SLOT, UNUSED_SLOT, DAMAGE_SLOT } from '../domain/review';
import { takenAt } from '../ui/CheckTable';
import { C, FONT } from '../ui/tokens';

const slot = (k: unknown) => (k === FREE_SLOT ? '作業写真' : k === UNUSED_SLOT ? 'レポートに載せない' : k === DAMAGE_SLOT ? '損傷' : typeof k === 'string' ? slotLabel(k, k) : '未分類');
const FIELD: Record<string, string> = {
  container_no: '番号', seal_no: 'シール番号', checks: '検品結果', worker_memo: '備考', booking_no: '番号', vessel: '便名・本船', cut_date: '期限', work_date: '作業日',
  cargo_name: '品名', cargo_qty: '個数', cargo_unit: '単位', delivery_place: '到着地', assignee_name: '担当者', assignee_contact: '連絡先', assignee_email: 'メール',
};
const KIND: Record<string, string> = { worker: '作業者用', driver: 'ドライバー用', viewer: '閲覧用', checker: '乙仲の確認用' };
const value = (v: unknown) => (v === null || v === undefined || v === '' ? '空欄' : String(v));

/** 1件を一文にする。画面に出すほどでない変更は null。 */
export function historyText(h: HistoryItem): string | null {
  const d = h.detail;
  if (h.what === 'photos') {
    if (h.action === 'create') return `写真を受信(${slot(d.slot_key)})`;
    const [a, b] = (d.slot_key ?? []) as unknown[];
    return `写真の分類を変更(${slot(a)} → ${slot(b)})`;
  }
  if (h.what === 'check') return h.action === 'open' ? '乙仲が暗証番号を決めて開いた' : h.action === 'reset' ? '乙仲の暗証番号を消した' : `乙仲が写真を確認(送付 ${value(d.sent)}枚、除外 ${value(d.excluded)}枚)`;
  if (h.what === 'publications') return 'レポートを発行・更新';
  if (h.what === 'share_links') {
    if (h.action === 'create') return `${KIND[String(d.kind)] ?? ''}リンクを発行`;
    return Array.isArray(d.revoked) ? (d.revoked[1] ? 'リンクを停止' : 'リンクを再開') : null;
  }
  if (h.action === 'create') return h.what === 'work_orders' ? '作業を登録' : `貨物を登録(${value(d.container_no)})`;
  const parts = Object.entries(d).filter(([k]) => FIELD[k]).map(([k, v]) => {
    const [a, b] = v as unknown[];
    return k === 'checks' ? '検品結果を入力' : `${FIELD[k]}を変更(${value(a)} → ${value(b)})`;
  });
  return parts.length ? parts.join('、') : null;
}

export function History({ repo, orderId }: { repo: AdminRepo; orderId: string }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState(false);
  async function load(open: boolean) {
    if (!open) return;
    try { setError(false); setItems((await repo.listHistory(orderId)).sort((a, b) => b.at.localeCompare(a.at))); } catch { setError(true); }
  }
  const rows = (items ?? []).map((h) => ({ h, text: historyText(h) })).filter((x) => x.text);
  return (
    <details onToggle={(e) => void load(e.currentTarget.open)} style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.line}`, fontFamily: FONT.sans }}>
      <summary style={{ fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>変更の記録</summary>
      <p style={{ fontSize: 12, color: C.text, margin: '8px 0' }}>自動で残る記録です。変更も削除もできません。</p>
      {error && <p style={{ fontSize: 13, color: C.negative }}>読み込めませんでした。</p>}
      {items && !rows.length && <p style={{ fontSize: 13, color: C.text }}>記録はまだありません。</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {rows.map(({ h, text }, i) => (
          <li key={i} style={{ padding: '7px 0', borderTop: i ? `1px solid ${C.line}` : 0, fontSize: 13, overflowWrap: 'anywhere' }}>
            {text}
            <div style={{ fontSize: 12, color: C.text }}>{takenAt(h.at)} {h.actor === 'link' ? '現場(リンク)' : h.actor === 'checker' ? '乙仲(リンク)' : h.actor === 'system' ? 'システム' : toDisplayId(h.actor)}</div>
          </li>
        ))}
      </ul>
    </details>
  );
}
