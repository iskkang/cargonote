import { slotLabel } from '../domain/slotText';
// 日本市場向けに日本語のみを扱う。ko/en/zh/ru は廃止した。
// Lang 型と LANGS を残してあるのは、言語切り替えの呼び出し側を一度に
// 書き換えずに済ませるためではなく、将来また複数言語に戻すときの
// 差し込み口を明示しておくためである。今は 'ja' しか存在しない。
export type Lang = 'ja';

export const LANGS: { code: Lang; label: string }[] = [{ code: 'ja', label: '日本語' }];

interface Strings {
  report: string; selectAll: string; download: string; wechatHint: string;
  date: string; customer: string; route: string; photos: string; unit: string;
  documents: string; noDocs: string; invalid: string;
}

export const T: Record<Lang, Strings> = {
  ja: {
    report: '作業写真レポート',
    selectAll: 'すべて選択',
    download: '選択した写真をダウンロード',
    // 日本の現場は WeChat を使わない。共有リンクをそのまま開く案内に置き換える。
    wechatHint: 'リンクをそのまま開いてご覧いただけます',
    date: '作業日',
    customer: '荷主・倉庫',
    route: '作業種別',
    photos: '写真',
    unit: '枚',
    documents: '書類',
    noDocs: '添付なし',
    invalid: 'リンクが正しくありません。',
  },
};

/** 表示名は撮影画面と同じ辞書から引く。無ければ保存された表示名を返す。 */
export function photoLabel(slotKey: string | null, fallback: string, _lang: Lang): string {
  return slotLabel(slotKey, fallback);
}
