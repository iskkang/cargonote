import { useEffect, useRef, useState } from 'react';
import { slotLabel } from '../domain/slotText';
import type { AdminRepo } from './repo';
import type { WorkOrderReview } from '../domain/review';
import { requiredSlots } from '../domain/template';
import { checklistStatus } from '../domain/checklist';
import { DAMAGE_SLOT, FREE_SLOT, UNUSED_SLOT } from '../domain/review';
import { createThumbUrls, createSignedViewerUrls } from './thumbs';
import { buildViewerManifest } from '../domain/viewer';
import { Card, Button, Badge, Skeleton } from '../ui/kit';
import { useConfirm, useToast } from '../ui/overlays';
import { analyzeReview, type AiReview, type AiIssue } from './ai';
import { useT } from './i18n';
import { SlotDiagram } from '../ui/SlotDiagram';
import { DOC_NAME, daysLate, isPod, podSummary } from '../domain/pod';
import type { ViewerManifest } from '../domain/viewer';
import { DriverRequest } from './DriverRequest';
import { PodPhotos } from './PodPhotos';
import { FreePhotos } from './FreePhotos';
import { CustomerMessage } from './CustomerMessage';
import { InterimShare } from './InterimShare';
import { History } from './History';
import { SendTo } from '../ui/SendTo';
import { RequestChoice } from '../ui/RequestChoice';
import { RequestMessage } from '../ui/RequestMessage';
import { buildQuickRequest, buildReminder, buildRequest } from '../domain/requestText';
import { kindOf } from '../domain/workKind';
import { checkResults, flowOf, slotsOf } from '../domain/flows';
import { cargoText } from '../domain/viewer';
import { CheckTable, takenAt } from '../ui/CheckTable';
import { cutText, shortDate } from '../domain/cut';
import { C, FONT } from '../ui/tokens';

export function ReviewPanel({
  workOrderId, repo, onBack, backLabel: backLabelProp, startAsReport = false,
  thumbUrls = (paths) => createThumbUrls(paths), signViewer = (paths) => createSignedViewerUrls(paths),
}: {
  workOrderId: string; repo: AdminRepo; onBack: () => void; backLabel?: string; startAsReport?: boolean;
  thumbUrls?: (paths: string[]) => Promise<Record<string, string>>;
  signViewer?: (paths: string[]) => Promise<Record<string, string>>;
}) {
  const t = useT();
  const confirm = useConfirm();
  const toast = useToast();
  const backLabel = backLabelProp ?? t.review.back;
  const [review, setReview] = useState<WorkOrderReview | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [publishedToken, setPublishedToken] = useState<string | null>(null);
  const [workerToken, setWorkerToken] = useState<string | null>(null);
  const [remind, setRemind] = useState(false);
  const [send, setSend] = useState(false);
  const [customer, setCustomer] = useState(false);
  const [driver, setDriver] = useState(false);
  const [redo, setRedo] = useState(false);
  const driverRef = useRef<HTMLDivElement>(null);
  const [issued, setIssued] = useState<ViewerManifest | null>(null);
  const [compact, setCompact] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [ai, setAi] = useState<Record<string, AiReview | 'loading' | 'error'>>({});

  useEffect(() => {
    let cancelled = false;
    setReview(null); setLoadError(false); setPublishedToken(null); setShowReport(false); setIssued(null);
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 20000));
    Promise.race([repo.getWorkOrderReview(workOrderId), timeout])
      .then(async (r) => {
        if (cancelled) return;
        if (!r) { setLoadError(true); return; }
        setReview(r);
        repo.getWorkerToken(workOrderId).then((tok) => !cancelled && setWorkerToken(tok)).catch(() => {});
        const paths = r.containers.flatMap((c) => c.photos.flatMap((p) => [p.thumbPath, p.displayPath].filter((x): x is string => !!x)));
        thumbUrls(paths).then((u) => !cancelled && setUrls(u)).catch(() => {});
        if (r.order.status === 'published') {
          const tok = await repo.getViewerToken(workOrderId).catch(() => null);
          if (!cancelled && tok) { setPublishedToken(tok); if (startAsReport) setShowReport(true); repo.getViewerManifest(tok).then((m) => !cancelled && setIssued(m)).catch(() => {}); }
        }
      })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
    // thumbUrls/signViewer are injected and stable per mount; excluding them
    // keeps this effect from re-running on every render (which reset the loading state).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workOrderId, repo, reloadKey, startAsReport]);

  // 現場から届いた写真を、開いたままでも反映する。枚数が変わったときだけ差し替える。
  const ids = (r: WorkOrderReview) => r.containers.map((c) => c.photos.map((p) => `${p.id}${p.slotKey}${p.confirmed}`).join() + JSON.stringify(c.container)).join('|') + [r.order.deliveryPlace, r.order.needCmr, r.order.docsDue].join();
  async function pull() {
    const r = await repo.getWorkOrderReview(workOrderId).catch(() => null);
    if (!r) return;
    setReview((cur) => (cur && ids(cur) === ids(r) ? cur : r));
    const missingUrls = r.containers.flatMap((c) => c.photos.flatMap((p) => [p.thumbPath, p.displayPath])).filter((x): x is string => !!x && !urls[x]);
    if (missingUrls.length) thumbUrls(missingUrls).then((u) => setUrls((v) => ({ ...v, ...u }))).catch(() => {});
  }
  const pullRef = useRef(pull); pullRef.current = pull;
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') void pullRef.current(); }, 30000);
    return () => clearInterval(id);
  }, []);
  async function move(photoId: string, slotKey: string) {
    try { await repo.setPhotoSlot(photoId, slotKey); if (!publishedToken) setCompact(true); await pull(); }
    catch { toast('変更できませんでした。もう一度お試しください。', 'negative'); }
  }

  async function confirmDoc(photoId: string) {
    try { await repo.confirmDocument(photoId); await pull(); toast('書類を確認済みにしました。', 'positive'); }
    catch { toast('確認済みにできませんでした。もう一度お試しください。', 'negative'); }
  }
  /** 使えない写真を外し、ドライバーへ撮り直しを頼む文面を開く。 */
  async function redoDoc(photoId: string) {
    try { await repo.setPhotoSlot(photoId, UNUSED_SLOT); await pull(); }
    catch { toast('変更できませんでした。もう一度お試しください。', 'negative'); return; }
    setRedo(true); setDriver(true); setSend(false); setCustomer(false); setRemind(false);
    setTimeout(() => driverRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50);
  }

  const viewerLink = publishedToken ? `${location.origin}/v/${publishedToken}` : null;

  if (loadError) return (
    <section style={{ fontFamily: FONT.sans, padding: 20 }}>
      <div style={sx.header}>
        <Button variant="ghost" onClick={onBack}>{backLabel}</Button>
      </div>
      <div style={{ color: C.text, fontSize: 14, marginBottom: 12 }}>{t.review.loadErr}</div>
      <Button onClick={() => setReloadKey((k) => k + 1)}>{t.review.retry}</Button>
    </section>
  );
  if (!review) return (
    <section style={{ fontFamily: FONT.sans }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Skeleton height={40} width={220} />
        <Skeleton height={220} style={{ borderRadius: 4 }} />
      </div>
    </section>
  );

  const slots = requiredSlots(review.template);
  const firstContainer = review.containers[0]?.container;

  // 配送のみの作業では、回収する CMR も「そろい具合」に数える。
  const cmr = !!review.order.needCmr && flowOf(review.template).key === 'delivery';
  let cap = 0; const req = (slots.length + (cmr ? 1 : 0)) * Math.max(review.containers.length, 1);
  for (const c of review.containers) {
    cap += checklistStatus(c.photos.map((p) => p.slotKey).filter((x): x is string => !!x), review.template).satisfied.length + (cmr && c.photos.some((p) => p.slotKey === 'pod_cmr') ? 1 : 0);
  }
  const pct = req ? Math.round((cap / req) * 100) : 0;
  const missing = req - cap;
  const freeCount = review.containers.reduce((n, c) => n + c.photos.filter((p) => p.slotKey === FREE_SLOT).length, 0);
  // 「撮るだけ」の作業では、撮影箇所の不足を責める表示をしない。
  const quick = freeCount > 0 || compact;
  const podKeys = (ps: { slotKey: string | null; hash?: string | null }[]) => ps.filter((p) => isPod(p.slotKey)).map((p) => `${p.slotKey}:${p.hash}`).sort().join();
  const pod = podSummary(review.containers.map((c) => c.container), review.containers.flatMap((c) => c.photos), review.order.needCmr);
  const late = daysLate(review.order, pod);
  const total = review.containers.reduce((n, c) => n + c.photos.filter((p) => p.slotKey !== UNUSED_SLOT).length, 0);
  const podCount = pod.cargo + pod.doc + pod.cmr + pod.ng;
  // 発行後に届いた配達の写真は、発行し直すまで受け取った方には見えない。
  const stale = !!publishedToken && !!issued && podKeys(review.containers.flatMap((c) => c.photos.map((p) => ({ slotKey: p.slotKey, hash: p.fileHash })))) !== podKeys(issued.containers.flatMap((c) => c.photos));
  const damagePhotos = review.containers.flatMap((c) => c.photos.filter((p) => p.slotKey === DAMAGE_SLOT));
  const damageCount = damagePhotos.length;
  const kind = kindOf(review.template);
  const flow = flowOf(review.template);
  const expectedQty = review.containers.length === 1 ? review.order.cargoQty ?? null : null;
  const results = review.containers.map((c) => ({ no: c.container.containerNo, rows: checkResults(flow, c.container.checks, expectedQty) })).filter((x) => x.rows.length);
  const ngCount = results.reduce((n, x) => n + x.rows.filter((r) => r.ng).length, 0);
  const o = review.order;
  const facts = ([
    ['依頼先', review.customer?.name ?? ''], ['業務', flow.key === 'vanning' ? `${flow.label}(${review.template.route ?? ''})` : flow.label], ['貨物', cargoText(o) ?? ''], [flow.reference, o.bookingNo ?? ''], [flow.carrier ?? '', o.vessel ?? ''],
    ['到着地', o.deliveryPlace ?? ''], [flow.deadline, o.cutDate ? `${shortDate(o.cutDate)}${o.status === 'published' ? '' : ` ${cutText(o.cutDate)}`}` : ''], [t.board.editDate, o.workDate ? shortDate(o.workDate) : ''],
  ] as [string, string][]).filter(([k, v]) => k && v);
  const workerLink = workerToken ? `${location.origin}/c/${workerToken}` : null;
  const quickLink = workerToken ? `${location.origin}/p/${workerToken}` : null;
  const req0 = {
    company: review.customer?.name ?? '', person: o.assigneeName, kind, flow, cargo: cargoText(o), nos: review.containers.map((c) => c.container.containerNo), requiredCount: req,
    bookingNo: o.bookingNo ?? null, vessel: o.vessel ?? null, cutDate: o.cutDate ?? null, warning: null,
  };
  const reminder = workerLink ? buildReminder({ ...req0, link: workerLink }, missing) : '';
  const thumbList = review.containers.flatMap((c) => c.photos.map((p) => p.thumbPath && urls[p.thumbPath]).filter(Boolean) as string[]);

  async function signed() {
    const paths = review!.containers.flatMap((c) => c.photos.flatMap((p) => [p.thumbPath, p.displayPath].filter((x): x is string => !!x)));
    return buildViewerManifest(review!, await signViewer(paths));
  }
  async function publish() {
    setPublishing(true);
    try {
      const manifest = await signed();
      const { viewerToken } = await repo.publish(workOrderId, manifest);
      setPublishedToken(viewerToken); setIssued(manifest);
      setShowReport(true);
    } finally { setPublishing(false); }
  }

  async function revoke() {
    const ok = await confirm({ title: t.review.revokeTitle, message: t.review.revokeMsg, confirmLabel: t.review.revoke, danger: true });
    if (!ok) return;
    await repo.revokePublication(workOrderId);
    setPublishedToken(null); setShowReport(false);
    repo.getWorkerToken(workOrderId).then(setWorkerToken).catch(() => {});
    toast(t.review.revoked, 'positive');
  }

  async function runAi(containerId: string, containerNo: string, photos: { slotKey: string | null; displayPath: string | null }[]) {
    const images = photos
      .filter((p) => p.displayPath && urls[p.displayPath])
      .map((p) => ({
        label: p.slotKey === DAMAGE_SLOT ? t.review.damageT
          : slotLabel(p.slotKey, review!.template.requiredPhotos.find((s) => s.key === p.slotKey)?.label ?? (p.slotKey ?? '')),
        imageUrl: urls[p.displayPath!] as string,
      }));
    if (images.length === 0) { setAi((a) => ({ ...a, [containerId]: 'error' })); return; }
    setAi((a) => ({ ...a, [containerId]: 'loading' }));
    try {
      const r = await analyzeReview({ images, expectedContainerNo: containerNo });
      setAi((a) => ({ ...a, [containerId]: r }));
    } catch {
      setAi((a) => ({ ...a, [containerId]: 'error' }));
    }
  }

  const updateNote = stale && (
    <div role="status" style={sx.stale}>
      <span>配達の写真が、発行したレポートと違っています。更新すると、同じリンクで最新の内容をご覧いただけます。</span>
      <Button onClick={() => publish().then(() => toast('レポートを更新しました。', 'positive'), () => toast('更新できませんでした。もう一度お試しください。', 'negative'))} disabled={publishing}>{publishing ? '更新中…' : 'レポートを更新する'}</Button>
    </div>
  );

  // ---- Published report screen ----
  if (viewerLink && showReport) {
    return (
      <section style={{ fontFamily: FONT.sans }}>
        <div style={sx.header}>
          <Button variant="ghost" onClick={startAsReport ? onBack : () => setShowReport(false)}>
            {startAsReport ? backLabel : t.review.reviewBack}
          </Button>
          <span style={{ fontSize: 13, color: C.text }}>{t.review.published}</span>
        </div>
        {updateNote}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
          <Button variant="ghost" onClick={revoke}>{t.review.revoke}</Button>
          <Button onClick={() => window.print()}>{t.review.pdf}</Button>
        </div>
        <Card style={{ padding: 0, overflow: 'hidden', maxWidth: 720 }}>
          <div style={sx.reportHead}>
            <div>
              <div style={sx.reportKicker}>{t.review.kicker}</div>
              <div style={sx.reportTitle}>{firstContainer?.containerNo}{review.containers.length > 1 ? ` ほか${review.containers.length - 1}件` : ''}</div>
            </div>
            <span style={sx.verified}>{t.review.verified}<br /><span style={{ fontSize: 9, fontWeight: 700 }}>{t.review.verifiedSub}</span></span>
          </div>
          <div style={{ padding: 18 }}>
            <div style={sx.tiles}>
              {!freeCount && <Tile label={t.review.rateT} value={`${pct}%`} accent={C.positive} />}
              <Tile label={t.review.photos} value={freeCount || podCount ? `${total}枚` : `${cap}/${req}`} />
              <Tile label={t.review.damageT} value={`${damageCount}`} accent={damageCount ? C.negative : undefined} />
              <Tile label={t.review.seal} value={firstContainer?.sealNo || '—'} />
            </div>
            {thumbList.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '14px 0' }}>
                {thumbList.slice(0, 6).map((u, i) => <img key={i} src={u} alt="" style={sx.reportThumb} />)}
              </div>
            )}
            {pod.doc > 0 && !stale && <div style={{ fontSize: 14, fontWeight: 700, marginTop: 14 }}>サイン済みの受領書 {pod.doc}枚{pod.at ? `(${takenAt(pod.at)})` : ''}</div>}
            {pod.cmr > 0 && !stale && <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>サイン済みの CMR {pod.cmr}枚</div>}
            {results.map((x) => <div key={x.no} style={{ marginTop: 14 }}>{results.length > 1 && <div style={{ fontWeight: 700, marginBottom: 6 }}>{x.no}</div>}<CheckTable rows={x.rows} showStage /></div>)}
            <div style={sx.chainRow}>
              <span style={{ fontSize: 12, color: C.text }}>{review.customer?.name ?? ''}</span>
              <span style={{ fontSize: 12, color: C.teal, fontWeight: 700 }}>{t.review.locked}</span>
            </div>
          </div>
        </Card>
        <Card style={{ marginTop: 12, maxWidth: 720 }}>
          <div style={{ fontSize: 12, color: C.text, marginBottom: 6 }}>{t.review.shareViewer}</div>
          <CustomerMessage manifest={issued ?? buildViewerManifest(review, {})} token={publishedToken!} place={o.deliveryPlace} email={review.customer?.email} />
        </Card>
      </section>
    );
  }

  // ---- Review screen ----
  return (
    <section style={{ fontFamily: FONT.sans }}>
      <div style={sx.header}>
        <Button variant="ghost" onClick={onBack}>{backLabel}</Button>
        </div>
      {updateNote}
      <dl style={sx.facts}>
        {facts.map(([k, v]) => <div key={k}><dt style={sx.factK}>{k}</dt><dd style={sx.factV}>{v}</dd></div>)}
      </dl>

      <div className="cn-review" style={sx.split}>
        <div>
          {review.containers.map(({ container, photos }) => (
            <div key={container.id} style={{ marginBottom: 18 }}>
              <div style={sx.plateRow}>
                <div><div style={sx.plate}>{container.containerNo}</div>{kind === 'container' && <div style={{ fontSize: 13, color: container.sealNo ? C.textStrong : C.text, marginTop: 2 }}>{t.review.seal} {container.sealNo || '未入力'}</div>}</div>
                <Button variant="ghost" onClick={() => runAi(container.id, container.containerNo, photos)}
                  disabled={ai[container.id] === 'loading'} style={{ padding: '7px 12px', fontSize: 13 }}>
                  {ai[container.id] === 'loading' ? t.review.aiRunning : t.review.aiRun}
                </Button>
              </div>
              <AiReviewCard result={ai[container.id]} t={t} />
              <FreePhotos photos={photos} slots={slots} flow={flow} urls={urls} readOnly={!!publishedToken} onMove={move} onZoom={setLightbox} />
              {flow.stages.filter((st) => st.key !== 'deliver').filter((st) => !quick || slotsOf(st, slots).some((s) => photos.some((p) => p.slotKey === s.key)) || checkResults({ ...flow, stages: [st] }, container.checks, expectedQty).length > 0).map((st) => (
                <div key={st.key} style={{ marginBottom: 18 }}>
                {flow.stages.length > 1 && <div style={sx.stageHead}>{st.label}</div>}
                <CheckTable rows={checkResults({ ...flow, stages: [st] }, container.checks, expectedQty)} />
              <div style={sx.grid}>
                {slotsOf(st, slots).filter((s) => !quick || photos.some((p) => p.slotKey === s.key)).map((slot, i) => {
                  const photo = photos.find((p) => p.slotKey === slot.key);
                  const url = photo?.thumbPath ? urls[photo.thumbPath] : undefined;
                  const large = (photo?.displayPath && urls[photo.displayPath]) || url;
                  const done = !!photo;
                  return (
                    <div key={slot.key} style={sx.pcard}>
                      <div style={{ position: 'relative' }}>
                        {url
                          ? <img src={url} alt={slotLabel(slot.key, slot.label)} style={{ ...sx.pthumb, cursor: 'zoom-in' }} onClick={() => large && setLightbox(large)} />
                          : <div style={{ ...sx.pthumb, ...sx.pmiss }} title={t.review.notCaptured}><SlotDiagram slotKey={slot.key} width={104} /></div>}
                        <span style={sx.pnum}>{String(i + 1).padStart(2, '0')}</span>
                      </div>
                      <div style={sx.plabel}>{slotLabel(slot.key, slot.label)}</div>
                      {photo?.capturedAt && <div style={{ fontSize: 11.5, color: C.text, marginBottom: 4 }}>{takenAt(photo.capturedAt)}</div>}
                      <Badge tone={done ? 'positive' : 'negative'}>{done ? t.review.captured2 : t.review.missing2}</Badge>
                      {quick && photo && !publishedToken && <button type="button" onClick={() => move(photo.id, FREE_SLOT)} style={sx.undo}>作業写真に戻す</button>}
                    </div>
                  );
                })}
              </div>
                </div>
              ))}
              <PodPhotos photos={photos} urls={urls} onMove={move} onZoom={setLightbox} onConfirm={confirmDoc} onRedo={redoDoc} />
              {flow.key === 'delivery' && !photos.some((p) => isPod(p.slotKey)) && <p style={{ fontSize: 14, color: C.text }}>配達の写真はまだ届いていません。</p>}
            </div>
          ))}

          {damagePhotos.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ ...sx.plate, color: C.negative }}>{t.review.damageSec(damageCount)}</div>
              <div style={sx.grid}>
                {damagePhotos.map((p, i) => {
                  const url = p.thumbPath ? urls[p.thumbPath] : undefined;
                  const large = (p.displayPath && urls[p.displayPath]) || url;
                  return (
                    <div key={i} style={sx.pcard}>
                      {url
                        ? <img src={url} alt={t.review.damageT} style={{ ...sx.pthumb, cursor: 'zoom-in' }} onClick={() => large && setLightbox(large)} />
                        : <div style={{ ...sx.pthumb, ...sx.pmiss }}>{t.review.image}</div>}
                      <div style={{ marginTop: 6 }}><Badge tone="negative">{t.review.damageT}</Badge></div>
                      {quick && !publishedToken && <button type="button" onClick={() => move(p.id, FREE_SLOT)} style={sx.undo}>作業写真に戻す</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <Card style={{ alignSelf: 'flex-start' }}>
          <div style={{ fontWeight: 700, color: C.navy, marginBottom: 12 }}>{t.review.summary}</div>
          {quick ? <div style={sx.bigPct}>{total}<span style={{ fontSize: 18 }}>枚</span> <span style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>届いた写真</span></div> : <>
          <div style={sx.bigPct}>{pct}<span style={{ fontSize: 18 }}>%</span> <span style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>{t.review.rate}</span></div>
          <div style={sx.pctTrack}><div style={{ ...sx.pctFill, width: `${pct}%` }} /></div>
          <SumRow label={t.review.captured} value={`${cap}${t.review.unit}`} dot={C.positive} />
          <SumRow label={t.review.missing} value={`${missing}${t.review.unit}`} dot={missing ? C.negative : C.muted} />
          </>}
          {quick && <><SumRow label="作業写真" value={`${freeCount}枚`} dot={freeCount ? C.positive : C.muted} /><SumRow label="撮影箇所を決めた写真" value={`${cap}枚`} dot={cap ? C.positive : C.muted} /></>}
          {podCount > 0 && flow.key !== 'delivery' && <SumRow label="配達の写真" value={`${podCount}枚`} dot={C.positive} />}
          <SumRow label={t.review.damage} value={`${damageCount}${t.review.unit}`} dot={damageCount ? C.negative : C.muted} />
          {flow.stages.some((x) => x.checks.length) && <SumRow label="検品の異常" value={`${ngCount}件`} dot={ngCount ? C.negative : C.muted} />}
          {publishedToken ? (
            <>
              <Button onClick={() => setShowReport(true)} style={{ width: '100%', marginTop: 14 }}>
                {t.review.viewReport}
              </Button>
              <Button variant="ghost" onClick={revoke} style={{ width: '100%', marginTop: 8 }}>
                {t.review.revoke}
              </Button>
            </>
          ) : (
            <Button onClick={publish} disabled={publishing} style={{ width: '100%', marginTop: 14 }}>
              {publishing ? t.review.publishing : t.review.publish}
            </Button>
          )}
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>配達書類の回収</div>
            <div style={{ fontSize: 13, color: C.text, marginTop: 4 }}>{pod.complete ? `受領済み${pod.at ? `(${takenAt(pod.at)})` : ''}` : pod.doc || pod.cargo ? `荷物 ${pod.cargo}枚、受領書 ${pod.doc}枚${o.needCmr ? `、CMR ${pod.cmr}枚` : ''}` : '荷物とサイン済みの受領書や CMR を、ドライバーに撮ってもらえます。'}</div>
            {pod.unchecked.length > 0 && <div data-testid="docs-check" style={{ fontSize: 13, marginTop: 6, fontWeight: 700, color: C.caution }}>{pod.unchecked.map((k) => DOC_NAME[k]).join('、')}の中身を確認してください</div>}
            {o.docsDue && pod.missing.length > 0 && <div data-testid="docs-due" style={{ fontSize: 13, marginTop: 6, fontWeight: 700, color: late ? C.negative : C.textStrong }}>{pod.missing.map((k) => DOC_NAME[k]).join('、')}が未着。{late ? `期限を${late}日過ぎています` : `期限 ${shortDate(o.docsDue)}`}</div>}
          </div>
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>リンクを送る</div>
            <SendTo value={send ? 'worker' : driver ? 'driver' : customer ? 'customer' : null}
              show={publishedToken ? ['driver'] : !workerLink || flow.key === 'delivery' ? ['driver', 'customer'] : ['worker', 'driver', 'customer']}
              onChange={(r) => { setSend(r === 'worker' && !send); setDriver(r === 'driver' && !driver); setRedo(false); setCustomer(r === 'customer' && !customer); setRemind(false); }} />
            {workerLink && !publishedToken && flow.key !== 'delivery' && missing > 0 && !quick && <Button variant="ghost" onClick={() => { setRemind((v) => !v); setSend(false); setDriver(false); setCustomer(false); }} style={{ width: '100%', marginTop: 8 }}>{t.review.reminderHead}</Button>}
          </div>
          <History repo={repo} orderId={workOrderId} />
        </Card>
      </div>

      {customer && !publishedToken && (
        <Card style={{ marginTop: 18 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>荷受人・お客様へ写真を送る</div>
          <InterimShare repo={repo} orderId={workOrderId} count={total} sign={signed} place={o.deliveryPlace} email={review.customer?.email} />
        </Card>
      )}

      {driver && (
        <div ref={driverRef}><Card style={{ marginTop: 18 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>ドライバーへ送る</div>
          <DriverRequest key={String(redo)} redo={redo} repo={repo} orderId={workOrderId} info={req0} place={o.deliveryPlace} needCmr={o.needCmr} docsDue={o.docsDue} pod={pod} onPlace={() => void pullRef.current()} />
        </Card></div>
      )}

      {send && workerLink && !publishedToken && (
        <Card style={{ marginTop: 18 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>作業者へ送る</div>
          <RequestChoice quick={{ text: buildQuickRequest({ ...req0, link: quickLink! }), url: quickLink! }} guided={{ text: buildRequest({ ...req0, link: workerLink }), url: workerLink }} subject={`撮影のお願い ${firstContainer?.containerNo ?? ''}`} email={o.assigneeEmail} testId="worker-link" />
        </Card>
      )}

      {remind && missing > 0 && workerLink && (
        <Card style={{ marginTop: 18 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>{t.review.reminderHead}</div>
          <RequestMessage text={reminder} subject={`${t.review.reminderSubject} ${firstContainer?.containerNo ?? ''}`} email={o.assigneeEmail} url={workerLink} />
        </Card>
      )}

      {lightbox && (
        <div style={sx.lbOverlay} role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt={t.review.zoomAlt} style={sx.lbImg} onClick={(e) => e.stopPropagation()} />
          <button type="button" onClick={() => setLightbox(null)} style={sx.lbClose} aria-label={t.common.close}>✕</button>
        </div>
      )}
    </section>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={sx.tile}>
      <div style={{ fontSize: 11, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: accent ?? C.navy, marginTop: 3 }}>{value}</div>
    </div>
  );
}
function SumRow({ label, value, dot }: { label: string; value: string; dot: string }) {
  return (
    <div style={sx.sumRow}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.text }}><span style={{ width: 8, height: 8, borderRadius: 999, background: dot }} />{label}</span>
      <span style={{ fontSize: 13, fontWeight: 700, color: C.navy }}>{value}</span>
    </div>
  );
}
const ISSUE_KEY: Record<Exclude<AiIssue, null>, 'aiBlur' | 'aiIllegible' | 'aiSubject'> = { blur: 'aiBlur', illegible: 'aiIllegible', mismatch: 'aiSubject' };

function AiReviewCard({ result, t }: { result: AiReview | 'loading' | 'error' | undefined; t: ReturnType<typeof useT> }) {
  if (!result || result === 'loading') return null;
  if (result === 'error') return <div style={sx.aiErr}>{t.review.aiFail}</div>;
  const r = result;
  const numTone = r.containerMatch === false ? C.negative : r.containerNo ? (r.iso6346Valid ? C.positive : C.caution) : C.caution;
  const reshoots = r.photos.filter((p) => p.reshoot);
  return (
    <div style={sx.aiCard}>
      <div style={sx.aiHead}>{t.review.aiTitle}</div>
      <div style={sx.aiTiles}>
        <div style={sx.aiTile}>
          <div style={sx.aiTileLabel}>{t.review.aiNumber}</div>
          <div style={{ ...sx.aiTileValue, color: numTone }}>
            {r.containerNo ?? t.review.aiUnread}
            {r.containerMatch === true ? ` · ${t.review.aiMatch}` : r.containerMatch === false ? ` · ${t.review.aiMismatch}` : ''}
          </div>
          <div style={sx.aiTileSub}>{t.review.aiSeal} {r.sealNo ?? '—'}</div>
        </div>
        <div style={sx.aiTile}>
          <div style={sx.aiTileLabel}>{t.review.aiDamage}</div>
          <div style={{ ...sx.aiTileValue, color: r.damage.detected ? C.negative : C.positive }}>
            {r.damage.detected ? (r.damage.summary || `${r.damage.items.length}`) : t.review.aiNoDamage}
          </div>
        </div>
        <div style={sx.aiTile}>
          <div style={sx.aiTileLabel}>{t.review.aiQualityOk}</div>
          <div style={{ ...sx.aiTileValue, color: reshoots.length ? C.caution : C.positive }}>{r.okCount}/{r.total}</div>
        </div>
      </div>
      {reshoots.length > 0 && (
        <div style={sx.aiReshoot}>
          <span style={{ color: C.caution, fontWeight: 700, fontSize: 13 }}>{t.review.aiReshoot} {reshoots.length}{t.review.aiUnit}</span>
          <div style={sx.aiChips}>
            {reshoots.map((p, i) => <span key={i} style={sx.aiChip}>{p.label}{p.issue ? ` · ${t.review[ISSUE_KEY[p.issue]]}` : ''}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

const sx = {
  stale: { display: 'flex', flexWrap: 'wrap' as const, gap: 12, alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', marginBottom: 16, background: C.cautionTint, fontSize: 14 } as const,
  undo: { display: 'block', marginTop: 5, padding: 0, border: 0, background: 'none', color: C.teal, fontSize: 12, fontFamily: FONT.sans, textDecoration: 'underline', cursor: 'pointer' } as const,
  stageHead: { fontSize: 15, fontWeight: 700, borderBottom: `1px solid ${C.lineStrong}`, paddingBottom: 5, marginBottom: 10 } as const,
  facts: { display: 'flex', flexWrap: 'wrap' as const, gap: '8px 28px', margin: '0 0 20px', padding: '12px 16px', background: C.white, border: `1px solid ${C.line}` } as const,
  factK: { fontSize: 12, color: C.text } as const,
  factV: { margin: '2px 0 0', fontSize: 14, fontWeight: 700 } as const,
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 } as const,
  split: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 300px', gap: 20, alignItems: 'start' } as const,
  plate: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 17, letterSpacing: '.06em', color: C.navy } as const,
  plateRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 } as const,
  aiErr: { fontFamily: FONT.sans, fontSize: 13, color: C.negative, margin: '-2px 0 12px' } as const,
  aiCard: { background: C.white, border: `1px solid ${C.lineStrong}`, borderRadius: 4, padding: 14, margin: '-2px 0 14px' } as const,
  aiHead: { display: 'flex', alignItems: 'center', gap: 7, fontFamily: FONT.sans, fontWeight: 700, fontSize: 14, color: C.tealHeavy, marginBottom: 10 } as const,
  aiTiles: { display: 'flex', gap: 8, flexWrap: 'wrap' as const } as const,
  aiTile: { flex: '1 1 140px', minWidth: 130, background: C.surfaceAlt, borderRadius: 4, padding: '10px 12px' } as const,
  aiTileLabel: { fontSize: 11, color: C.muted, fontWeight: 700 } as const,
  aiTileValue: { fontSize: 15, fontWeight: 700, marginTop: 3, lineHeight: 1.3 } as const,
  aiTileSub: { fontSize: 12, color: C.text, marginTop: 4 } as const,
  aiReshoot: { marginTop: 12, paddingTop: 10, borderTop: `1px solid ${C.line}` } as const,
  aiChips: { display: 'flex', flexWrap: 'wrap' as const, gap: 6, marginTop: 7 } as const,
  aiChip: { fontFamily: FONT.sans, fontSize: 12, fontWeight: 700, color: C.caution, background: C.cautionTint, borderRadius: 999, padding: '4px 11px' } as const,
  grid: { display: 'flex', flexWrap: 'wrap' as const, gap: 10 } as const,
  pcard: { width: 120 } as const,
  pthumb: { width: 120, height: 90, objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt, display: 'block' } as const,
  pmiss: { display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: C.muted } as const,
  pnum: { position: 'absolute' as const, top: 6, left: 6, background: 'rgba(15,27,38,.72)', color: C.white, fontSize: 11, fontWeight: 700, borderRadius: 5, padding: '1px 6px' } as const,
  plabel: { fontSize: 12, fontWeight: 700, color: C.textStrong, margin: '6px 0 4px' } as const,
  bigPct: { fontFamily: FONT.sans, fontSize: 34, fontWeight: 700, color: C.navy, lineHeight: 1 } as const,
  pctTrack: { height: 8, background: C.surfaceAlt, borderRadius: 999, overflow: 'hidden', margin: '10px 0 14px' } as const,
  pctFill: { height: '100%', background: C.positive, borderRadius: 999 } as const,
  sumRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderTop: `1px solid ${C.line}` } as const,
  reportHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `1px solid ${C.line}`, padding: '18px 20px' } as const,
  reportKicker: { fontFamily: FONT.sans, fontSize: 11, color: C.text } as const,
  reportTitle: { fontFamily: FONT.sans, fontSize: 19, fontWeight: 700, color: C.navy, marginTop: 4 } as const,
  verified: { border: `2px solid ${C.teal}`, color: C.teal, borderRadius: 4, padding: '6px 10px', fontSize: 12, fontWeight: 700, textAlign: 'center' as const, lineHeight: 1.2 } as const,
  tiles: { display: 'flex', gap: 10, flexWrap: 'wrap' as const } as const,
  tile: { flex: 1, minWidth: 80, background: C.surfaceAlt, borderRadius: 4, padding: '12px 14px' } as const,
  reportThumb: { width: 96, height: 72, objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
  chainRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.line}` } as const,
  lbOverlay: { position: 'fixed' as const, inset: 0, background: 'rgba(15,27,38,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 60, cursor: 'zoom-out' } as const,
  lbImg: { maxWidth: '92vw', maxHeight: '88vh', objectFit: 'contain' as const, borderRadius: 4, cursor: 'default' } as const,
  lbClose: { position: 'fixed' as const, top: 16, right: 20, width: 40, height: 40, borderRadius: 999, border: 0, background: 'rgba(255,255,255,.15)', color: C.white, fontSize: 18, cursor: 'pointer' } as const,
};
