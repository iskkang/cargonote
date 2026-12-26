/**
 * 受け取る方の画面の言葉。発行済みレポートには日本語の文言が保存されているので、日本語を鍵にして引く。
 * 現場が自由に書いた文字(品名、備考、置き場)は訳さない。
 */
export type ViewLang = 'ja' | 'en' | 'ru' | 'zh' | 'ko';
export const VIEW_LANGS: { code: ViewLang; name: string }[] = [
  { code: 'ja', name: '日本語' }, { code: 'en', name: 'English' }, { code: 'ru', name: 'Русский' }, { code: 'zh', name: '中文' }, { code: 'ko', name: '한국어' },
];
export const isViewLang = (x: unknown): x is ViewLang => VIEW_LANGS.some((l) => l.code === x);
/** ドライバーの言語から、レポートで使える言語へ。カザフスタンとキルギスの荷受人にはロシア語で出す。 */
export const viewLangOf = (l: string | null): ViewLang => (isViewLang(l) ? l : l === 'kk' || l === 'ky' ? 'ru' : l ? 'en' : 'ja');

type Row = [en: string, ru: string, zh: string, ko: string];
const D: Record<string, Row> = {
  '作業写真レポート': ['Cargo photo report', 'Фотоотчёт о грузе', '货物照片报告', '화물 사진 보고서'],
  '印刷・PDF 保存': ['Print / save as PDF', 'Печать / PDF', '打印 / 保存 PDF', '인쇄 · PDF 저장'],
  'すべて選択': ['Select all', 'Выбрать все', '全选', '전체 선택'],
  '選択した写真をダウンロード': ['Download selected', 'Скачать выбранные', '下载所选照片', '선택한 사진 다운로드'],
  'このリンクでは写真を見られません。': ['The photos are not available at this link.', 'По этой ссылке фото недоступны.', '此链接无法查看照片。', '이 링크로는 사진을 볼 수 없습니다.'],
  '発行元が公開を止めたか、リンクが途中で切れています。送られた方へご確認ください。': ['The sender has stopped sharing, or part of the link is missing. Please check with the person who sent it.', 'Отправитель закрыл доступ, или ссылка скопирована не полностью. Уточните у того, кто её прислал.', '发件方已停止分享，或链接不完整。请向发送链接的人确认。', '보낸 쪽에서 공개를 중지했거나 링크가 일부 잘렸습니다. 링크를 보낸 분께 확인해 주세요.'],
  '読み込めませんでした。': ['Could not load the page.', 'Не удалось загрузить.', '加载失败。', '불러오지 못했습니다.'],
  '通信を確認してもう一度お試しください。': ['Check your connection and try again.', 'Проверьте соединение и повторите попытку.', '请检查网络后重试。', '통신 상태를 확인하고 다시 시도해 주세요.'],
  '再読み込み': ['Reload', 'Обновить', '重新加载', '다시 불러오기'],
  '作業日': ['Date', 'Дата', '作业日期', '작업일'], '荷主・倉庫': ['Shipper / warehouse', 'Отправитель / склад', '货主/仓库', '화주 · 창고'],
  '作業種別': ['Service', 'Вид работ', '作业类型', '작업 종류'], '写真': ['Photos', 'Фото', '照片', '사진'], '貨物': ['Cargo', 'Груз', '货物', '화물'],
  'シール番号': ['Seal No.', 'Номер пломбы', '封条号', '씰 번호'], '注文番号': ['Order No.', 'Номер заказа', '订单号', '주문번호'], '照合値': ['Hash', 'Хеш', '校验值', '대조값'],
  '本船・次航': ['Vessel / voyage', 'Судно / рейс', '船名/航次', '본선 · 항차'], '本船・便名': ['Vessel / flight', 'Судно / рейс', '船名/航班', '본선 · 편명'], '便名': ['Flight', 'Рейс', '航班', '편명'], '到着地': ['Destination', 'Место доставки', '目的地', '도착지'],
  // 照合
  '写真を照合する': ['Verify photos', 'Проверить фото', '校验照片', '사진 대조'], '照合中…': ['Verifying…', 'Проверка…', '校验中…', '대조 중…'],
  'すべての写真が、受信したときのままです。': ['All photos are unchanged since they were received.', 'Все фото не изменены с момента получения.', '所有照片自接收后均未更改。', '모든 사진이 처음 받은 그대로입니다.'],
  '受信したときと違う写真があります。発行元へご確認ください。': ['Some photos differ from what was received. Please contact the sender.', 'Некоторые фото отличаются от полученных. Обратитесь к отправителю.', '部分照片与接收时不同，请联系发件方。', '처음 받은 것과 다른 사진이 있습니다. 보낸 곳에 확인해 주세요.'],
  '照合できない写真があります。時間をおいてもう一度お試しください。': ['Some photos could not be verified. Please try again later.', 'Некоторые фото не удалось проверить. Повторите позже.', '部分照片无法校验，请稍后重试。', '대조하지 못한 사진이 있습니다. 잠시 후 다시 시도해 주세요.'],
  '受信時と一致': ['Unchanged', 'Не изменено', '一致', '원본과 일치'], '受信時と不一致': ['Different', 'Отличается', '不一致', '원본과 다름'], '受信': ['Received', 'Получено', '接收', '수신'],
  // 業務の流れ
  '輸出・航空': ['Export, air', 'Экспорт, авиа', '出口 空运', '수출 항공'], '輸出・海上 FCL': ['Export, sea FCL', 'Экспорт, море FCL', '出口 海运 FCL', '수출 해상 FCL'], '輸出・海上 LCL': ['Export, sea LCL', 'Экспорт, море LCL', '出口 海运 LCL', '수출 해상 LCL'],
  '輸入・海上 FCL': ['Import, sea FCL', 'Импорт, море FCL', '进口 海运 FCL', '수입 해상 FCL'], '輸入・LCL、航空': ['Import, LCL / air', 'Импорт, LCL / авиа', '进口 LCL/空运', '수입 LCL · 항공'],
  '保管のみ': ['Storage', 'Хранение', '仅仓储', '보관'], 'バンニングのみ': ['Container loading', 'Загрузка контейнера', '仅装箱', '컨테이너 적재'], '配送のみ': ['Delivery', 'Доставка', '仅配送', '배송'],
  // 工程
  '入荷検品': ['Receiving inspection', 'Приёмка на складе', '入库检验', '입고 검품'], '貨物の検品': ['Cargo inspection', 'Осмотр груза', '货物检验', '화물 검품'], '保管': ['Storage', 'Хранение', '仓储', '보관'],
  '空港へ搬出': ['Dispatch to airport', 'Отправка в аэропорт', '运往机场', '공항 반출'], 'CFS へ搬出': ['Dispatch to CFS', 'Отправка на CFS', '运往 CFS', 'CFS 반출'], 'バンニング': ['Container loading', 'Загрузка контейнера', '装箱', '컨테이너 적재'],
  'デバンニング': ['Container unloading', 'Разгрузка контейнера', '拆箱', '컨테이너 하역'], '配送車へ積込': ['Loading for delivery', 'Погрузка для доставки', '装车配送', '배송차 상차'], '出庫': ['Dispatch', 'Отгрузка со склада', '出库', '출고'],
  '配達・受領': ['Delivery and receipt', 'Доставка и получение', '送达签收', '배송 · 인수'], '損傷・追加の写真': ['Damage and extra photos', 'Повреждения и доп. фото', '破损及补充照片', '파손 · 추가 사진'], '作業写真': ['Work photos', 'Фото работ', '作业照片', '작업 사진'],
  // 撮影箇所
  '空コンテナ': ['Empty container', 'Пустой контейнер', '空箱', '빈 컨테이너'], '半積み': ['Half loaded', 'Загружен наполовину', '装载一半', '절반 적재'], '満載': ['Fully loaded', 'Полная загрузка', '装满', '만재'], 'ショアリング・固縛後': ['After securing', 'После крепления', '加固后', '고박 후'],
  '片扉閉鎖': ['One door closed', 'Закрыта одна дверь', '关闭单门', '한쪽 문 닫힘'], '封印完了(両扉)': ['Both doors sealed', 'Обе двери опломбированы', '双门封闭', '봉인 완료'], 'シール接写': ['Seal close-up', 'Пломба крупно', '封条特写', '씰 근접'], 'CSC プレート': ['CSC plate', 'Табличка CSC', 'CSC 铭牌', 'CSC 플레이트'],
  '到着時の扉': ['Doors on arrival', 'Двери по прибытии', '到达时箱门', '도착 시 문'], '到着時のシール': ['Seal on arrival', 'Пломба по прибытии', '到达时封条', '도착 시 씰'], '開扉直後': ['Just after opening', 'Сразу после открытия', '开门后', '문 연 직후'], '取り出し後の庫内': ['Inside after unloading', 'Внутри после разгрузки', '卸货后箱内', '하역 후 내부'],
  '貨物の外装': ['Outer packaging', 'Внешняя упаковка', '货物外包装', '화물 외장'], '荷姿・個数': ['Packing and quantity', 'Упаковка и количество', '包装及件数', '포장 · 수량'], 'ラベル・ケースマーク': ['Labels / case marks', 'Этикетки / маркировка', '标签/唛头', '라벨 · 케이스마크'], '保管状態': ['In storage', 'На хранении', '存放状态', '보관 상태'],
  '出荷時の荷姿': ['Packed for dispatch', 'Упаковка перед отгрузкой', '出货包装', '출하 포장'], 'トラック積込後': ['Loaded on truck', 'Погружено в машину', '装车后', '트럭 상차 후'], '損傷': ['Damage', 'Повреждение', '破损', '파손'],
  '引き渡した荷物': ['Delivered cargo', 'Переданный груз', '已交付的货物', '넘겨준 화물'], 'サイン済みの受領書': ['Signed receipt', 'Подписанная накладная', '已签字的签收单', '사인 받은 인수증'], 'サイン済みの CMR': ['Signed CMR', 'Подписанная CMR', '已签字的 CMR', '사인 받은 CMR'], '配達時の傷・数量違い': ['Damage / quantity at delivery', 'Повреждение / недостача при доставке', '送达时破损/数量不符', '배송 시 파손 · 수량 차이'],
  // 検品項目
  '実際の個数': ['Actual quantity', 'Фактическое количество', '实际件数', '실제 수량'], '外装の状態': ['Outer packaging', 'Состояние упаковки', '外包装状态', '외장 상태'], '包装の状態': ['Wrapping and pallets', 'Обёртка и паллеты', '包装状态', '포장 상태'], '寸法': ['Dimensions', 'Размеры', '尺寸', '치수'], '重量': ['Weight', 'Вес', '重量', '중량'], '置き場': ['Location', 'Место хранения', '库位', '보관 위치'],
  '積み込んだ個数': ['Quantity loaded', 'Погружено мест', '装车件数', '상차 수량'], '積込時の外装の状態': ['Packaging when loaded', 'Упаковка при погрузке', '装车时外包装', '상차 시 외장 상태'], '車両番号': ['Truck No.', 'Номер машины', '车牌号', '차량번호'], '引き渡した相手': ['Handed to', 'Кому передано', '交接人', '인계 상대'], '庫内の状態': ['Inside condition', 'Состояние внутри', '箱内状态', '내부 상태'],
  // 結果
  '問題なし': ['OK', 'В порядке', '正常', '이상 없음'], '異常あり': ['Problem', 'Есть замечание', '异常', '이상 있음'],
  'つぶれ': ['crushed', 'вмятина', '压扁', '찌그러짐'], '破れ・穴': ['torn / hole', 'разрыв / дыра', '破裂/孔洞', '찢김 · 구멍'], '水ぬれ': ['wet', 'намокание', '水湿', '젖음'], '汚れ': ['dirty', 'загрязнение', '污渍', '오염'], 'その他': ['other', 'другое', '其他', '기타'],
  '貼付なし': ['missing', 'отсутствует', '未贴', '미부착'], '内容違い': ['wrong content', 'неверные данные', '内容不符', '내용 다름'], '読めない': ['unreadable', 'не читается', '无法辨认', '판독 불가'], '緩み': ['loose', 'ослабло', '松动', '느슨함'], '割れ・折れ': ['broken', 'сломано', '断裂', '깨짐'], '荷崩れ': ['collapsed', 'груз развалился', '倒塌', '무너짐'],
  '番号違い': ['wrong number', 'неверный номер', '号码不符', '번호 다름'], '切断・破損': ['cut / broken', 'срезано / повреждено', '切断/破损', '절단 · 파손'], 'シールなし': ['no seal', 'нет пломбы', '无封条', '씰 없음'], '異臭': ['odour', 'запах', '异味', '이취'], '穴・破損': ['hole / damage', 'дыра / повреждение', '孔洞/破损', '구멍 · 파손'],
};
const AT: Record<Exclude<ViewLang, 'ja'>, number> = { en: 0, ru: 1, zh: 2, ko: 3 };
const QTY: Record<Exclude<ViewLang, 'ja'>, { plan: string; short: string; over: string; pcs: string }> = {
  en: { plan: 'planned', short: 'short', over: 'over', pcs: 'pcs' }, ru: { plan: 'план', short: 'недостача', over: 'излишек', pcs: 'шт.' },
  zh: { plan: '计划', short: '短少', over: '多出', pcs: '件' }, ko: { plan: '예정', short: '부족', over: '초과', pcs: '개' },
};

export function tr(lang: ViewLang, s: string): string {
  if (lang === 'ja' || !s) return s;
  const one = (x: string) => D[x]?.[AT[lang]] ?? x;
  if (D[s]) return one(s);
  let m = s.match(/^作業写真 (\d+\/\d+)$/); // 「撮るだけ」の写真は日付つき
  if (m) return `${one('作業写真')} ${m[1]}`;
  const q = QTY[lang];
  m = s.match(/^(\d+)\(予定 (\d+)、(\d+) (不足|過剰)\)$/);
  if (m) return `${m[1]} (${q.plan} ${m[2]}, ${m[4] === '不足' ? q.short : q.over} ${m[3]})`;
  m = s.match(/^異常あり:(.*)$/);
  if (m) return `${one('異常あり')}: ${m[1].split('、').map((x) => (/^\d+個$/.test(x) ? `${parseInt(x, 10)} ${q.pcs}` : one(x))).join(', ')}`;
  return s;
}

/** 荷受人・お客様へ写真を送るときの文面。日本語は従来のレポート文面を使う。 */
export const NOTICE: Record<Exclude<ViewLang, 'ja'>, { subject: string; hello: string; lead: string; no: string; goods: string; photos: string; last: string; ng: string; open: string; bye: string }> = {
  en: { subject: 'Cargo photos', hello: 'Hello,', lead: 'Here are the photos of your cargo.', no: 'No.', goods: 'Cargo', photos: 'Photos', last: 'Latest photo', ng: 'Problems found', open: 'Open here (no login needed):', bye: 'Best regards,' },
  ru: { subject: 'Фото груза', hello: 'Здравствуйте!', lead: 'Направляем фотографии вашего груза.', no: 'Номер', goods: 'Груз', photos: 'Фото', last: 'Последнее фото', ng: 'Замечания', open: 'Открыть (вход не требуется):', bye: 'С уважением,' },
  zh: { subject: '货物照片', hello: '您好,', lead: '现发送您货物的照片。', no: '编号', goods: '货物', photos: '照片', last: '最近拍摄', ng: '发现异常', open: '点击查看(无需登录):', bye: '谢谢。' },
  ko: { subject: '화물 사진', hello: '안녕하세요.', lead: '화물 사진을 보내드립니다.', no: '번호', goods: '화물', photos: '사진', last: '최근 촬영일', ng: '이상 항목', open: '아래에서 바로 보실 수 있습니다(로그인 불필요).', bye: '감사합니다.' },
};
