import { useEffect, useRef, useState } from 'react';
import { slotLabel, slotInstruction } from '../domain/slotText';
import { useParams } from 'react-router-dom';
import type { WorkerClient } from './workerClient';
import { getWorkerClient } from '../admin/repoFactory';
import type { Container, WorkOrder, WorkTypeTemplate, RequiredPhotoSlot } from '../domain/types';
import { shortDate } from '../domain/cut';
import { iso6346Valid } from '../domain/iso6346';
import { isPendingNo, kindOf, type WorkKind } from '../domain/workKind';
import { flowOf, requiredChecks, slotsOf, type Checks, type Stage, type StageKey } from '../domain/flows';
import { cargoText } from '../domain/viewer';
import { SampleNote } from '../ui/SampleNote';
import { ChecksForm } from './ChecksForm';
import { SlotDiagram } from '../ui/SlotDiagram';
import { groupByPhase } from '../domain/photoPhase';
import { DAMAGE_SLOT } from '../domain/review';
import { makeVariants } from '../lib/image';
import { sha256Hex } from '../lib/hash';
import { supabase } from '../lib/supabase';
import { uploadSlotPhoto } from './uploadPhoto';
import { enqueueShot, pendingShots, markShotUploaded } from './offlineQueue';
import { PageShell, Brand, Card, Badge, Button } from '../ui/kit';
import { C, FONT } from '../ui/tokens';

const rid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** ISO 6346 = 4 letters + 6 digits + 1 check digit. Split the check digit for emphasis. */
function splitPlate(no: string): { body: string; check: string | null } {
  const m = /^([A-Z]{4}\d{6})(\d)$/.exec(no.replace(/\s+/g, ''));
  return m ? { body: `${m[1].slice(0, 4)} ${m[1].slice(4)}`, check: m[2] } : { body: no, check: null };
}

type Step = 'intro' | 'capture' | 'submit';

export function WorkerCapture({ client = getWorkerClient(), sample }: { client?: WorkerClient; sample?: boolean } = {}) {
  const { token } = useParams();
  const [state, setState] = useState<{ order: WorkOrder; template: WorkTypeTemplate; containers: Container[] } | null>(null);
  const [activeId, setActiveId] = useState<string>('');
  const [notFound, setNotFound] = useState(false);
  const [capturedBy, setCapturedBy] = useState<Record<string, string[]>>({});
  const [step, setStep] = useState<Step>('intro');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [pending, setPending] = useState(0);
  const [stageKey, setStageKey] = useState<StageKey | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Checks>>({});

  useEffect(() => {
    client.bootstrap(token ?? '').then((r) => {
      if (!r || r.containers.length === 0) { setNotFound(true); return; }
      setState({ order: r.order, template: r.template, containers: r.containers });
      setActiveId(r.containers[0].id);
    }).catch(() => setNotFound(true));
  }, [client, token]);

  async function refresh(containerId: string) {
    const photos = await client.listPhotos(token ?? '', containerId);
    setCapturedBy((prev) => ({ ...prev, [containerId]: photos.filter((p) => p.slotKey).map((p) => p.slotKey as string) }));
  }
  useEffect(() => { if (state) state.containers.forEach((c) => void refresh(c.id)); }, [state]);

  // Offline drain: retry queued shots when connectivity returns (and once on load).
  const drainRef = useRef<() => void>(() => {});
  useEffect(() => {
    const on = () => { setOnline(true); drainRef.current(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => { if (state) drainRef.current(); }, [state]);

  if (notFound) return (
    <PageShell  style={sx.page}>
      <p style={{ color: C.caution, fontFamily: FONT.sans }}>リンクが正しくありません。</p>
    </PageShell>
  );
  if (!state) return <PageShell  style={sx.page}>{null}</PageShell>;

  const containers = state.containers;
  const container = containers.find((c) => c.id === activeId) ?? containers[0];
  const captured = capturedBy[container.id] ?? [];
  const flow = flowOf(state.template);
  const stage = flow.stages.find((x) => x.key === stageKey) ?? flow.stages[0];
  const allSlots = state.template.requiredPhotos.filter((s) => s.required);
  // 撮影と提出は、選んだ工程だけを対象にする。
  const slots = slotsOf(stage, allSlots);
  const groups = groupByPhase(slots);
  const total = slots.length;
  const done = slots.filter((x) => captured.includes(x.key)).length;
  const missingSlots = slots.filter((s) => !captured.includes(s.key));
  const damageShots = captured.filter((k) => k === DAMAGE_SLOT).length;
  const plate = splitPlate(container.containerNo);
  const containerMissing = (c: Container) => slots.filter((s) => !(capturedBy[c.id] ?? []).includes(s.key));
  const multi = containers.length > 1;
  const kind = kindOf(state.template);
  const staged = flow.stages.length > 1;
  const needsNo = kind === 'container' && (stage.key === 'van' || stage.key === 'devan');
  const checksLeft = (c: Container) => requiredChecks(stage).filter((k) => !c.checks?.[k.key]?.v);
  const incomplete = containers.filter((c) => containerMissing(c).length > 0 || checksLeft(c).length > 0);
  const stageDone = (st: Stage, c: Container) => slotsOf(st, allSlots).every((x) => (capturedBy[c.id] ?? []).includes(x.key)) && requiredChecks(st).every((k) => c.checks?.[k.key]?.v);
  const draftKey = `${container.id}:${stage.key}`;
  const expectedQty = multi ? null : state.order.cargoQty ?? null;
  const o = state.order;

  async function updatePending() { try { setPending((await pendingShots()).length); } catch { setPending(0); } }

  async function drain() {
    if (sample) return;
    const items = await pendingShots().catch(() => null);
    if (!items) return;
    for (const it of items) {
      try {
        await uploadSlotPhoto(it.blob, { slotKey: it.slotKey, containerId: it.containerId }, {
          makeVariants, sha256Hex,
          storage: { upload: (path, body, opts) => supabase.storage.from('captures').upload(path, body, opts) },
          insertPhoto: (p) => client.insertPhoto(it.token, p),
          now: () => new Date().toISOString(),
        });
        await markShotUploaded(it.id);
      } catch { /* still offline — keep it pending */ }
    }
    if (state) for (const c of state.containers) await refresh(c.id);
    await updatePending();
  }
  drainRef.current = drain;

  async function shoot(slotKey: string, photo: Blob) {
    setError(null);
    if (sample) {
      // 見本では写真をどこにも送らない。撮影済みの表示だけを進める。
      await client.insertPhoto('', { containerId: container.id, slotKey, displayPath: '', thumbPath: '', fileHash: '', byteSize: 0, capturedAt: new Date().toISOString() });
      await refresh(container.id);
      return;
    }
    try {
      await uploadSlotPhoto(photo, { slotKey, containerId: container.id }, {
        makeVariants, sha256Hex,
        storage: { upload: (path, body, opts) => supabase.storage.from('captures').upload(path, body, opts) },
        insertPhoto: (p) => client.insertPhoto(token ?? '', p),
        now: () => new Date().toISOString(),
      });
      await refresh(container.id);
    } catch (e) {
      // Offline or upload failed → queue it; it uploads automatically when back online.
      try {
        await enqueueShot({ id: rid(), token: token ?? '', containerId: container.id, slotKey, blob: photo, capturedAt: new Date().toISOString(), status: 'pending' });
        setCapturedBy((prev) => ({ ...prev, [container.id]: Array.from(new Set([...(prev[container.id] ?? []), slotKey])) }));
        await updatePending();
      } catch {
        console.error('upload failed', e);
        setError(`アップロードに失敗しました — ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  const tabs = multi && (
    <div style={sx.tabs}>
      {containers.map((c) => {
        const cd = slots.filter((s) => (capturedBy[c.id] ?? []).includes(s.key)).length;
        const complete = total > 0 && cd >= total;
        const active = c.id === container.id;
        return (
          <button key={c.id} type="button" onClick={() => setActiveId(c.id)}
            style={{ ...sx.tab, ...(active ? sx.tabActive : {}) }}>
            {complete ? '✓ ' : ''}{splitPlate(c.containerNo).body}
            <span style={sx.tabCount}>{cd}/{total}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <PageShell  style={sx.page}>
      {sample && <SampleNote>作業する方の画面を試せます。写真も入力内容も送信・保存されません。<a href="/sample" style={{ color: C.teal }}>見本の一覧へ戻る</a></SampleNote>}
      {step === 'intro' && (
        <>
          <div style={sx.header}><Brand /></div>
          <div style={sx.breadcrumb}>{staged ? flow.label : 'バンニング写真の撮影'}{multi ? `(${containers.length}件)` : ''}</div>

          {tabs}

          <div style={sx.plate}>
            <div style={sx.plateLabel}>{kind === 'container' ? 'コンテナ番号' : '管理番号'}</div>
            <div style={sx.plateNo}>{plate.body}{plate.check && <span style={sx.check}>{plate.check}</span>}</div>
          </div>

          <Card style={sx.infoCard}>
            {o.bookingNo && <InfoRow label={flow.reference} value={o.bookingNo} />}
            {o.vessel && flow.carrier && <InfoRow label={flow.carrier} value={o.vessel} />}
            {cargoText(o) && <InfoRow label="貨物" value={cargoText(o)!} />}
            {o.cutDate && <InfoRow label={flow.deadline} value={shortDate(o.cutDate)} />}
            {o.workDate && <InfoRow label="作業日" value={shortDate(o.workDate)} />}
            <InfoRow label="担当者" value={o.assigneeName || '—'} />
            {state.order.assigneeContact && <InfoRow label="連絡先" value={state.order.assigneeContact} />}
          </Card>

          {state.template.warningText && (
            <Card style={sx.warnCard}>
              <span style={{ color: C.caution, fontWeight: 700, fontSize: 13, fontFamily: FONT.sans }}>{state.template.warningText}</span>
            </Card>
          )}

          {staged ? (
            <>
              <div style={sx.sectionHead}><span style={sx.sectionTitle}>作業する工程を選んでください</span></div>
              {flow.stages.map((st) => {
                const ss = slotsOf(st, allSlots);
                const doneAll = stageDone(st, container);
                return (
                  <button key={st.key} type="button" onClick={() => { setStageKey(st.key); setSubmitted(false); setStep('capture'); }} style={sx.stageBtn}>
                    <span style={{ minWidth: 0 }}><b style={{ fontSize: 16 }}>{st.label}</b><span style={sx.stageSub}>写真 {ss.filter((x) => captured.includes(x.key)).length}/{ss.length}{st.checks.length ? `、検品項目 ${requiredChecks(st).filter((k) => container.checks?.[k.key]?.v).length}/${requiredChecks(st).length}` : ''}</span></span>
                    <Badge tone={doneAll ? 'positive' : 'neutral'} style={{ flexShrink: 0 }}>{doneAll ? '済み' : 'ひらく'}</Badge>
                  </button>
                );
              })}
            </>
          ) : (
            <>
          <div style={sx.sectionHead}><span style={sx.sectionTitle}>必要な写真</span><span style={sx.countDim}>{total}枚</span></div>
          {groups.map((g) => (
            <div key={g.phase} style={{ marginBottom: 10 }}>
              <div style={sx.groupLabel}>{g.phase}</div>
              {g.slots.map((s) => <div key={s.key} style={sx.previewRow}>{slotLabel(s.key, s.label)}</div>)}
            </div>
          ))}

          <Button onClick={() => setStep('capture')} style={sx.cta}>撮影を開始</Button>
            </>
          )}
          <div style={sx.footNote}>途中で閉じても、同じリンクから続けられます。</div>
        </>
      )}

      {step === 'capture' && (
        <>
          <div style={sx.captureHead}>
            <span style={sx.captureTitle}>{staged ? stage.label : '撮影チェックリスト'}</span>
            <span style={{ fontSize: 13, fontFamily: FONT.sans, color: incomplete.length === 0 ? C.positive : C.tealStrong }}>{done}/{total}</span>
          </div>
          <div style={sx.progressTrack}><div style={{ ...sx.progressFill, width: total ? `${(done / total) * 100}%` : '0%' }} /></div>

          {multi && <div style={sx.tabsWrap}>{tabs}<div style={sx.activePlate}>{plate.body}{plate.check ? plate.check : ''}</div></div>}

          {error && <Card style={sx.errorCard}><span style={{ color: C.negative, fontWeight: 700, fontSize: 13, fontFamily: FONT.sans }}>{error}</span></Card>}

          {(pending > 0 || !online) && (
            <div style={sx.syncRow}>
              <span style={{ ...sx.syncDot, background: online ? C.caution : C.negative }} />
              {online ? `送信待ち ${pending}枚。自動で送信しています` : `電波がありません。送信待ち ${pending}枚は、つながると自動で送信します`}
            </div>
          )}

          {staged && <button type="button" onClick={() => setStep('intro')} style={sx.back}>工程の一覧へ戻る</button>}

          {needsNo && <NumberForm key={container.id} container={container} kind={kind} onSave={async (v) => {
            await client.updateContainer(token ?? '', container.id, v);
            setState((p) => p && { ...p, containers: p.containers.map((c) => (c.id === container.id ? { ...c, containerNo: v.containerNo || c.containerNo, sealNo: v.sealNo } : c)) });
          }} />}

          {stage.checks.length > 0 && (
            <ChecksForm key={draftKey} stage={stage} saved={container.checks ?? {}} draft={drafts[draftKey] ?? {}} expected={expectedQty} unit={o.cargoUnit ?? null}
              onDraft={(d) => setDrafts((p) => ({ ...p, [draftKey]: d }))}
              onSave={async (v) => {
                await client.saveChecks(token ?? '', container.id, v);
                setState((p) => p && { ...p, containers: p.containers.map((c) => (c.id === container.id ? { ...c, checks: { ...c.checks, ...v } } : c)) });
                setDrafts((p) => ({ ...p, [draftKey]: {} }));
              }} />
          )}

          {groups.map((g) => {
            const phase = stage.key === 'van' ? g.phase : '写真';
            const gDone = g.slots.filter((s) => captured.includes(s.key)).length;
            return (
              <div key={g.phase} style={{ marginTop: 14 }}>
                <div style={sx.groupHead}><span style={sx.groupLabel}>{phase}</span><span style={sx.countDim}>{gDone}/{g.slots.length}</span></div>
                {g.slots.map((s) => <SlotRow key={s.key} slot={s} done={captured.includes(s.key)} onShoot={(f) => shoot(s.key, f)} />)}
              </div>
            );
          })}

          <div style={sx.damageBox}>
            <div style={sx.damageHead}>
              <span style={{ fontWeight: 700, color: C.textStrong }}>損傷・追加の写真</span>
              <span style={{ fontSize: 13, color: damageShots ? C.negative : C.text }}>{damageShots}枚</span>
            </div>
            <div style={sx.damageHint}>貨物に損傷があれば、写真を追加で撮って送ってください。(複数枚可)</div>
            <label style={sx.damageBtn}>＋ 損傷写真を追加
              <input type="file" accept="image/*" capture="environment" hidden multiple
                onChange={(e) => { Array.from(e.target.files ?? []).forEach((f) => shoot(DAMAGE_SLOT, f)); e.target.value = ''; }} />
            </label>
          </div>

          <Button onClick={() => setStep('submit')} style={sx.cta}>提出前の確認</Button>
        </>
      )}

      {step === 'submit' && (
        <>
          <div style={sx.captureHead}><span style={sx.captureTitle}>提出前の確認</span><span style={{ fontSize: 13, color: C.text, fontFamily: FONT.sans }}>{multi ? `${containers.length - incomplete.length}/${containers.length} コンテナ` : `${done}/${total} 撮影`}</span></div>
          {needsNo && containers.some((c) => isPendingNo(c.containerNo) || !c.sealNo) && (
            <div style={{ ...sx.numBox, margin: '0 0 12px', fontFamily: FONT.sans, fontSize: 14 }}>コンテナ番号またはシール番号がまだ入力されていません。<button type="button" onClick={() => setStep('capture')} style={{ ...sx.textBtn, width: 'auto', display: 'inline', margin: 0, padding: 0, color: C.teal, textDecoration: 'underline', fontSize: 14 }}>入力する</button></div>
          )}
          {incomplete.length > 0 ? (
            <>
              <Card style={{ ...sx.warnCard, textAlign: 'center' }}>
                <div style={{ fontSize: 26, marginBottom: 6 }}>!</div>
                <div style={{ fontWeight: 700, color: C.textStrong, fontFamily: FONT.sans }}>{multi ? `コンテナ ${incomplete.length}本が未完了です` : `${[missingSlots.length ? `写真が${missingSlots.length}枚` : '', checksLeft(container).length ? `検品項目が${checksLeft(container).length}件` : ''].filter(Boolean).join('、')} 残っています`}</div>
                <div style={{ fontSize: 12, color: C.text, marginTop: 6, fontFamily: FONT.sans }}>保存を押していない検品結果は届きません。</div>
              </Card>
              {multi
                ? incomplete.map((c) => (
                    <div key={c.id} style={sx.row}>
                      <div style={{ flex: 1 }}><div style={sx.rowLabel}>{splitPlate(c.containerNo).body}</div><div style={sx.rowInstr}>{containerMissing(c).length + checksLeft(c).length}件 不足</div></div>
                      <button type="button" onClick={() => { setActiveId(c.id); setStep('capture'); }} style={sx.shoot}>移動</button>
                    </div>
                  ))
                : missingSlots.map((s) => (
                    <div key={s.key} style={sx.row}>
                      <div style={{ flex: 1 }}><div style={sx.rowLabel}>{slotLabel(s.key, s.label)}</div><div style={sx.rowInstr}>{slotInstruction(s.key, s.instruction)}</div></div>
                      <Badge tone="negative">不足</Badge>
                    </div>
                  ))}
              {!multi && checksLeft(container).map((k) => (
                <div key={k.key} style={sx.row}><div style={{ flex: 1 }}><div style={sx.rowLabel}>{k.label}</div></div><Badge tone="negative">未入力</Badge></div>
              ))}
              <Button onClick={() => { if (multi && incomplete[0]) setActiveId(incomplete[0].id); setStep('capture'); }} style={sx.cta}>残りを入力する</Button>
              <button type="button" onClick={() => setSubmitted(true)} style={sx.textBtn}>このまま提出</button>
            </>
          ) : (
            <>
              <Card style={{ ...sx.infoCard, textAlign: 'center' }}>
                <div style={{ fontSize: 26, marginBottom: 6 }}>✓</div>
                <div style={{ fontWeight: 700, color: C.textStrong, fontFamily: FONT.sans }}>{multi ? `コンテナ ${containers.length}本すべて撮影しました` : `${staged ? `${stage.label}の` : ''}写真${total}枚${stage.checks.length ? 'と検品項目' : ''}がそろいました`}</div>
              </Card>
              <Button onClick={() => setSubmitted(true)} style={sx.cta}>提出</Button>
            </>
          )}
        </>
      )}

      {submitted && (
        <div style={sx.overlay} role="dialog" aria-modal="true">
          <div style={sx.modal}>
            <div style={sx.modalCheck}>✓</div>
            <div style={sx.modalTitle}>送信が完了しました。</div>
            <div style={sx.modalText}>撮影した写真は事務所へ届いています。この画面はそのまま閉じてください。</div>
            {staged && <Button variant="ghost" onClick={() => { setSubmitted(false); setStep('intro'); }} style={{ marginTop: 16 }}>ほかの工程を続ける</Button>}
          </div>
        </div>
      )}
    </PageShell>
  );
}

/** コンテナ番号・シール番号の入力。番号未定のまま依頼された場合もここで確定する。 */
function NumberForm({ container, kind, onSave }: { container: Container; kind: WorkKind; onSave: (v: { containerNo: string; sealNo: string | null }) => Promise<void> }) {
  const pending = isPendingNo(container.containerNo);
  const [no, setNo] = useState(pending ? '' : container.containerNo);
  const [seal, setSeal] = useState(container.sealNo ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const clean = kind === 'container' ? no.replace(/[\s-]/g, '').toUpperCase() : no.trim();
  const odd = kind === 'container' && clean.length > 0 && !iso6346Valid(clean);
  const dirty = (clean !== '' && clean !== container.containerNo) || seal.trim() !== (container.sealNo ?? '');
  async function save() {
    setBusy(true); setMsg(null);
    try { await onSave({ containerNo: clean, sealNo: seal.trim() || null }); setNo(clean); setMsg({ ok: true, text: '保存しました。' }); }
    catch { setMsg({ ok: false, text: '保存できませんでした。電波の届く場所でもう一度押してください。' }); }
    finally { setBusy(false); }
  }
  return (
    <div style={sx.numBox}>
      <label style={sx.numLabel}>コンテナ番号
        <input value={no} onChange={(e) => { setNo(e.target.value); setMsg(null); }} placeholder="例: TCLU1234567" autoCapitalize="characters" autoComplete="off" style={sx.numInput} />
      </label>
      {odd && <div role="alert" style={sx.numWarn}>番号が正しくない可能性があります。扉の表示(英字4+数字7桁)と見比べてください。</div>}
      <label style={sx.numLabel}>シール番号
        <input value={seal} onChange={(e) => { setSeal(e.target.value); setMsg(null); }} autoCapitalize="characters" autoComplete="off" style={sx.numInput} />
      </label>
      <Button onClick={save} disabled={!dirty || busy} style={{ width: '100%' }}>{busy ? '保存しています' : '番号を保存'}</Button>
      {msg && <div role="status" style={{ ...sx.numWarn, color: msg.ok ? C.positive : C.negative, margin: '8px 0 0' }}>{msg.text}</div>}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={sx.infoRow}><span style={sx.infoLabel}>{label}</span><span style={sx.infoValue}>{value}</span></div>
  );
}

function SlotRow({ slot, done, onShoot }: { slot: RequiredPhotoSlot; done: boolean; onShoot: (f: Blob) => void }) {
  return (
    <div style={sx.row}>
      <SlotDiagram slotKey={slot.key} width={84} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={sx.rowLabel}>{slotLabel(slot.key, slot.label)}</div>
        <div style={sx.rowInstr}>{slotInstruction(slot.key, slot.instruction)}</div>
        {done && <Badge tone="positive" style={{ marginTop: 6 }}>撮影済み</Badge>}
      </div>
      <label style={done ? sx.reshoot : sx.shoot}>{done ? '撮り直し' : '撮影'}
        <input type="file" accept="image/*" capture="environment" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onShoot(f); e.target.value = ''; }} />
      </label>
    </div>
  );
}

const sx = {
  stageBtn: { display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 12, textAlign: 'left' as const, padding: '15px 14px', marginBottom: 8, background: C.white, border: `1px solid ${C.lineStrong}`, borderRadius: 4, fontFamily: FONT.sans, color: C.textStrong, cursor: 'pointer' } as const,
  stageSub: { display: 'block', fontSize: 13, color: C.text, marginTop: 4 } as const,
  back: { border: 0, background: 'none', padding: '12px 0 0', color: C.teal, textDecoration: 'underline', fontSize: 14, fontFamily: FONT.sans, cursor: 'pointer' } as const,
  numBox: { background: C.surfaceAlt, padding: 14, marginTop: 14 } as const,
  numLabel: { display: 'block', fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, marginBottom: 12 } as const,
  numInput: { display: 'block', width: '100%', marginTop: 5, padding: '11px 12px', fontSize: 17, fontFamily: FONT.sans, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong } as const,
  numWarn: { fontFamily: FONT.sans, fontSize: 13, color: C.caution, margin: '-4px 0 12px' } as const,
  page: { background: C.white, padding: 16, maxWidth: 480, margin: '0 auto' } as const,
  header: { paddingBottom: 14, borderBottom: `1px solid ${C.line}`, marginBottom: 14 } as const,
  breadcrumb: { fontFamily: FONT.sans, fontSize: 12, color: C.text, marginBottom: 8 } as const,
  tabs: { display: 'flex', gap: 6, overflowX: 'auto' as const, paddingBottom: 4, marginBottom: 10 } as const,
  tab: { flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 6, background: C.surfaceAlt, border: `1px solid ${C.line}`, color: C.text, borderRadius: 999, padding: '6px 12px', fontSize: 12, fontWeight: 700, fontFamily: FONT.sans, cursor: 'pointer', letterSpacing: '.03em' } as const,
  tabActive: { background: C.teal, borderColor: C.teal, color: C.white } as const,
  tabCount: { fontSize: 10, opacity: 0.8, fontWeight: 700 } as const,
  tabsWrap: { marginTop: 10 } as const,
  activePlate: { fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, color: C.tealStrong, letterSpacing: '.04em', marginTop: 2 } as const,
  plate: { background: C.surfaceAlt, border: `1px solid ${C.line}`, borderRadius: 4, padding: '12px 16px', marginBottom: 12 } as const,
  plateLabel: { fontFamily: FONT.sans, fontSize: 10, color: C.text, marginBottom: 5 } as const,
  plateNo: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 26, letterSpacing: '.06em', color: C.textStrong, display: 'flex', alignItems: 'center', gap: 10 } as const,
  check: { background: C.teal, color: C.white, borderRadius: 7, padding: '0 10px', fontSize: 20, lineHeight: '30px' } as const,
  infoCard: { padding: 14, marginBottom: 12 } as const,
  infoRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', fontFamily: FONT.sans } as const,
  infoLabel: { fontSize: 12, color: C.text, width: 78, flexShrink: 0 } as const,
  infoValue: { fontSize: 14, color: C.textStrong, fontWeight: 700 } as const,
  warnCard: { marginBottom: 12, padding: '12px 14px', borderLeft: `4px solid ${C.caution}` } as const,
  errorCard: { marginTop: 12, padding: '10px 14px', borderLeft: `4px solid ${C.negative}` } as const,
  syncRow: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, padding: '9px 12px', borderRadius: 4, background: C.line, fontFamily: FONT.sans, fontSize: 12.5, color: C.text } as const,
  syncDot: { width: 8, height: 8, borderRadius: 999, flexShrink: 0 } as const,
  sectionHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 8px' } as const,
  sectionTitle: { fontWeight: 700, color: C.textStrong, fontFamily: FONT.sans } as const,
  countDim: { fontSize: 12, color: C.text, fontFamily: FONT.sans } as const,
  groupLabel: { fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, color: C.tealStrong, marginBottom: 4 } as const,
  groupHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } as const,
  previewRow: { fontFamily: FONT.sans, fontSize: 13, color: C.text, padding: '2px 0' } as const,
  captureHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 } as const,
  captureTitle: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 18, color: C.textStrong } as const,
  progressTrack: { height: 6, background: C.line, borderRadius: 999, overflow: 'hidden' } as const,
  progressFill: { height: '100%', background: C.teal, borderRadius: 999, transition: 'width .25s' } as const,
  row: { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: `1px solid ${C.line}` } as const,
  rowLabel: { fontWeight: 700, color: C.textStrong, fontSize: 14, fontFamily: FONT.sans } as const,
  rowInstr: { fontSize: 12, color: C.text, marginTop: 2, fontFamily: FONT.sans } as const,
  shoot: { background: C.teal, color: C.white, borderRadius: 4, padding: '11px 18px', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: FONT.sans, flexShrink: 0 } as const,
  reshoot: { background: 'transparent', color: C.text, border: `1px solid ${C.text}`, borderRadius: 4, padding: '10px 10px', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: FONT.sans, flexShrink: 0 } as const,
  damageBox: { marginTop: 18, padding: 14, border: `1px dashed ${C.negative}`, borderRadius: 4, background: 'rgba(220,38,38,0.06)' } as const,
  damageHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: FONT.sans } as const,
  damageHint: { fontSize: 12, color: C.text, margin: '6px 0 10px', fontFamily: FONT.sans } as const,
  damageBtn: { display: 'inline-block', background: 'transparent', color: C.negative, border: `1px solid ${C.negative}`, borderRadius: 4, padding: '8px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: FONT.sans } as const,
  cta: { width: '100%', marginTop: 18, padding: 12, fontSize: 15 } as const,
  textBtn: { display: 'block', width: '100%', marginTop: 10, background: 'transparent', border: 0, color: C.text, fontFamily: FONT.sans, fontSize: 13, cursor: 'pointer' } as const,
  footNote: { textAlign: 'center' as const, fontFamily: FONT.sans, fontSize: 12, color: C.text, marginTop: 12 } as const,
  overlay: { position: 'fixed' as const, inset: 0, background: 'rgba(15,27,38,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 50 } as const,
  modal: { background: C.white, borderRadius: 4, padding: '28px 24px', maxWidth: 340, width: '100%', textAlign: 'center' as const, fontFamily: FONT.sans } as const,
  modalCheck: { width: 52, height: 52, margin: '0 auto 14px', borderRadius: 999, background: C.tealTint, color: C.teal, fontSize: 28, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const,
  modalTitle: { fontSize: 19, fontWeight: 700, color: C.navy } as const,
  modalText: { fontSize: 13, color: C.text, marginTop: 8, lineHeight: 1.6 } as const,
};
