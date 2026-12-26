/** 到着地のドライバー向けの文面。国をまたぐ配達があるので、この画面と依頼文だけは言語を選べる。 */
export const DRIVER_LANGS = [
  { code: 'ja', name: '日本語' }, { code: 'en', name: 'English' }, { code: 'ru', name: 'Русский' },
  { code: 'kk', name: 'Қазақша' }, { code: 'ky', name: 'Кыргызча' },
  { code: 'zh', name: '中文' }, { code: 'ko', name: '한국어' }, { code: 'vi', name: 'Tiếng Việt' },
] as const;
export type DriverLang = (typeof DRIVER_LANGS)[number]['code'];
export const isDriverLang = (x: unknown): x is DriverLang => DRIVER_LANGS.some((l) => l.code === x);

const KEY = 'concheck-driver-lang';
/** 本人が選んだ言語、リンクで指定された言語、端末の言語の順に使う。 */
export function initialLang(search: string, device: readonly string[] = navigator.languages ?? []): DriverLang {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* 保存できない端末 */ }
  const found = [saved, new URLSearchParams(search).get('lang'), ...device.map((d) => d.slice(0, 2).toLowerCase())].find(isDriverLang);
  return found ?? 'ja';
}
export function saveLang(l: DriverLang) { try { localStorage.setItem(KEY, l); } catch { /* 保存できない端末 */ } }

export interface DriverText {
  lang: string; tabs: string; fallback: string; badLink: string; badNet: string;
  cargo: string; cargoHint: string; doc: string; docHint: string; docCheck: string; cmr: string; cmrHint: string; ng: string; photoAlt: string;
  shoot: string; again: string; arrived: (n: number) => string;
  sending: string; sent: string; waiting: string; failed: string;
  statusWaiting: (n: number) => string;
  doneTitle: string; doneText: string; doneRest: (n: number) => string;
  msg: { subject: string; hello: string; ask: string; no: string; goods: string; date: string; place: string; how: string; how3: string; one: string; two: string; three: string; late: string; lateAsk: string; lateList: string; redo: string; redoAsk: string; redoList: string; auto: string; damage: string; bye: string };
}

export const DRIVER_TEXT: Record<DriverLang, DriverText> = {
  ja: {
    lang: '言語', tabs: '配達する貨物', fallback: '配達の記録',
    badLink: 'このリンクは使えません。期限が切れているか、リンクが途中で切れている可能性があります。依頼元へご確認ください。',
    badNet: '読み込めませんでした。電波の届く場所で、もう一度リンクを開いてください。',
    cargo: '引き渡した荷物', cargoHint: '届け先に置いた状態で、全体を撮ってください', doc: 'サイン済みの受領書', docHint: '書類全体とサインが入るように撮ってください',
    cmr: 'サイン済みの CMR', cmrHint: '国際道路貨物運送状です。荷受人のサインか印が入るように撮ってください',
    docCheck: '文字とサインは読めますか。ぼやけていたら撮り直してください。', ng: '傷・数量違いを指摘されたとき、その箇所を撮る', photoAlt: '撮った写真',
    shoot: '撮影する', again: '撮り直す・追加で撮る', arrived: (n) => `${n}枚 届いています`,
    sending: '送信中', sent: '送信済み', waiting: '電波待ち', failed: '送れませんでした',
    statusWaiting: (n) => `電波が弱いため${n}枚が残っています。つながったときに、この画面を開いていれば自動で送ります。`,
   
    doneTitle: '配達の記録が届きました', doneText: 'お疲れさまでした。このまま画面を閉じてください。', doneRest: (n) => `残り${n}件です。上の番号を選んで続けてください。`,
    msg: { subject: '配達時の撮影のお願い', hello: '配送ご担当者様\n\nお世話になっております。', ask: '下記貨物の配達時に、写真の撮影をお願いいたします。', no: '番号', goods: '貨物', date: '配送予定日', place: 'お届け先',
      redo: '配達書類の撮り直しのお願い', redoAsk: 'お送りいただいた書類の写真で、文字やサインを確認できませんでした。お手数ですが、書類全体が入るように撮り直してお送りください。', redoList: '撮り直す書類',
      how3: '下のリンクをスマートフォンで開き、次の3つを撮るだけです。', three: '荷受人のサインか印が入った CMR', late: '配達書類のお願い(未着)', lateAsk: '下記貨物の配達書類が、まだ届いておりません。お手元の書類を撮影してお送りください。', lateList: '未着の書類',
      how: '下のリンクをスマートフォンで開き、次の2つを撮るだけです。', one: '引き渡した荷物', two: '受取サインの入った受領書', auto: '撮り終えたら「送信する」を押してください。アプリの登録やログインは不要です。',
      damage: '傷や数量違いを指摘されたときは、同じ画面からその箇所もお撮りください。', bye: 'よろしくお願いいたします。' },
  },
  en: {
    lang: 'Language', tabs: 'Cargo to deliver', fallback: 'Delivery record',
    badLink: 'This link does not work. It may have expired or been cut off. Please check with the person who sent it.',
    badNet: 'Could not load. Please open the link again where you have a signal.',
    cargo: 'Delivered cargo', cargoHint: 'Take a photo of all the cargo at the delivery point', doc: 'Signed receipt', docHint: 'Show the whole document and the signature',
    cmr: 'Signed CMR', cmrHint: 'Show the whole CMR with the receiver’s signature or stamp',
    docCheck: 'Can you read the text and signature? If blurry, take it again.', ng: 'Receiver reports damage or wrong quantity: take a photo', photoAlt: 'Photo taken',
    shoot: 'Take photo', again: 'Retake or add a photo', arrived: (n) => `Photos received: ${n}`,
    sending: 'Sending', sent: 'Sent', waiting: 'Waiting for signal', failed: 'Not sent',
    statusWaiting: (n) => `Weak signal. Photos waiting: ${n}. Keep this page open and they will be sent automatically.`,
   
    doneTitle: 'Delivery record received', doneText: 'Thank you. You can close this page.', doneRest: (n) => `Deliveries left: ${n}. Choose the next number above.`,
    msg: { subject: 'Request for delivery photos', hello: 'Hello,', ask: 'Please take photos when you deliver the cargo below.', no: 'No.', goods: 'Cargo', date: 'Delivery date', place: 'Deliver to',
      redo: 'Please retake the document photo', redoAsk: 'We could not read or confirm the document in the photo you sent. Please take it again, showing the whole document and the signature.', redoList: 'Retake',
      how3: 'Open this link on your phone and take three photos:', three: 'The CMR signed or stamped by the receiver', late: 'Delivery documents still missing', lateAsk: 'We have not yet received the delivery documents for the cargo below. Please photograph them and send them to us.', lateList: 'Missing',
      how: 'Open this link on your phone and take two photos:', one: 'The delivered cargo', two: 'The receipt signed by the receiver', auto: 'Then press Send. No app or login is needed.',
      damage: 'If the receiver reports damage or a wrong quantity, please photograph that too on the same page.', bye: 'Thank you.' },
  },
  zh: {
    lang: '语言', tabs: '要配送的货物', fallback: '送货记录',
    badLink: '此链接无法使用。可能已过期或链接不完整,请与发送人确认。', badNet: '无法加载。请在有信号的地方重新打开链接。',
    cargo: '已交付的货物', cargoHint: '货物放到收货地点后,拍下全部货物', doc: '已签字的签收单', docHint: '请拍到整张单据和签字',
    cmr: '已签字的 CMR', cmrHint: '请拍到整张 CMR 以及收货人的签字或盖章',
    docCheck: '文字和签字能看清吗?如果模糊,请重拍。', ng: '收货人指出破损或数量不符时,拍下该处', photoAlt: '已拍照片',
    shoot: '拍照', again: '重拍或补拍', arrived: (n) => `已收到 ${n} 张`,
    sending: '发送中', sent: '已发送', waiting: '等待信号', failed: '发送失败',
    statusWaiting: (n) => `信号较弱,还有 ${n} 张未发送。请保持此页面打开,恢复信号后会自动发送。`,
   
    doneTitle: '已收到送货记录', doneText: '辛苦了,可以关闭此页面。', doneRest: (n) => `还剩 ${n} 件,请在上方选择编号继续。`,
    msg: { subject: '送货拍照请求', hello: '您好,', ask: '请在交付以下货物时协助拍照。', no: '编号', goods: '货物', date: '预计送货日', place: '收货地址',
      redo: '请重拍送货单据', redoAsk: '您发来的单据照片无法看清或确认。请重新拍摄,拍到整张单据和签字。', redoList: '需要重拍',
      how3: '请用手机打开以下链接,拍三张照片即可:', three: '收货人签字或盖章的 CMR', late: '送货单据尚未收到', lateAsk: '以下货物的送货单据尚未收到。请将手头的单据拍照后发送给我们。', lateList: '未收到',
      how: '请用手机打开以下链接,拍两张照片即可:', one: '已交付的货物', two: '收货人签字的签收单', auto: '拍完后请点击“发送”。无需安装应用或登录。',
      damage: '如收货人指出破损或数量不符,请在同一页面拍下该处。', bye: '谢谢。' },
  },
  ko: {
    lang: '언어', tabs: '배송할 화물', fallback: '배송 기록',
    badLink: '사용할 수 없는 링크입니다. 기한이 지났거나 링크가 잘렸을 수 있습니다. 보낸 분께 확인해 주세요.', badNet: '불러오지 못했습니다. 전파가 잡히는 곳에서 링크를 다시 열어 주세요.',
    cargo: '넘겨준 화물', cargoHint: '배송지에 내려놓은 상태로 전체를 찍어 주세요', doc: '사인 받은 인수증', docHint: '서류 전체와 사인이 나오게 찍어 주세요',
    cmr: '사인 받은 CMR', cmrHint: 'CMR 전체와 받는 분의 사인이나 도장이 나오게 찍어 주세요',
    docCheck: '글자와 사인이 잘 보이나요? 흐리면 다시 찍어 주세요.', ng: '파손·수량 차이를 지적받으면 그 부분 찍기', photoAlt: '찍은 사진',
    shoot: '사진 찍기', again: '다시 찍기 · 더 찍기', arrived: (n) => `${n}장 도착`,
    sending: '보내는 중', sent: '전송 완료', waiting: '전파 대기', failed: '전송 실패',
    statusWaiting: (n) => `전파가 약해 ${n}장이 남아 있습니다. 이 화면을 열어 두면 연결될 때 자동으로 보냅니다.`,
   
    doneTitle: '배송 기록이 도착했습니다', doneText: '수고하셨습니다. 화면을 닫으셔도 됩니다.', doneRest: (n) => `${n}건 남았습니다. 위에서 번호를 골라 계속해 주세요.`,
    msg: { subject: '배송 사진 촬영 요청', hello: '안녕하세요.', ask: '아래 화물을 배송하실 때 사진 촬영을 부탁드립니다.', no: '번호', goods: '화물', date: '배송 예정일', place: '배송지',
      redo: '배송 서류 재촬영 요청', redoAsk: '보내 주신 서류 사진에서 글자나 사인을 확인하지 못했습니다. 서류 전체와 사인이 나오게 다시 찍어 보내 주세요.', redoList: '다시 찍을 서류',
      how3: '휴대폰으로 아래 링크를 열어 세 가지만 찍어 주세요.', three: '받는 분의 사인이나 도장이 있는 CMR', late: '배송 서류 미도착 안내', lateAsk: '아래 화물의 배송 서류가 아직 도착하지 않았습니다. 가지고 계신 서류를 찍어 보내 주세요.', lateList: '미도착 서류',
      how: '휴대폰으로 아래 링크를 열어 두 가지만 찍어 주세요.', one: '넘겨준 화물', two: '받는 분이 사인한 인수증', auto: '다 찍으면 「전송」을 눌러 주세요. 앱 설치나 로그인은 필요 없습니다.',
      damage: '파손이나 수량 차이를 지적받으면 같은 화면에서 그 부분도 찍어 주세요.', bye: '감사합니다.' },
  },
  ru: {
    lang: 'Язык', tabs: 'Груз для доставки', fallback: 'Запись о доставке',
    badLink: 'Ссылка не работает. Возможно, истёк срок или она скопирована не полностью. Уточните у отправителя.', badNet: 'Не удалось загрузить. Откройте ссылку ещё раз там, где есть связь.',
    cargo: 'Переданный груз', cargoHint: 'Сфотографируйте весь груз на месте доставки', doc: 'Подписанная накладная', docHint: 'В кадре должны быть весь документ и подпись',
    cmr: 'Подписанная CMR', cmrHint: 'В кадре должна быть вся CMR с подписью или печатью получателя',
    docCheck: 'Текст и подпись читаются? Если фото размыто, сделайте новое.', ng: 'Получатель указал на повреждение или недостачу: сделать фото', photoAlt: 'Сделанное фото',
    shoot: 'Сделать фото', again: 'Переснять или добавить фото', arrived: (n) => `Получено фото: ${n}`,
    sending: 'Отправка', sent: 'Отправлено', waiting: 'Ждём связь', failed: 'Не отправлено',
    statusWaiting: (n) => `Слабая связь. Не отправлено фото: ${n}. Не закрывайте страницу, они отправятся автоматически.`,
   
    doneTitle: 'Запись о доставке получена', doneText: 'Спасибо! Страницу можно закрыть.', doneRest: (n) => `Осталось доставок: ${n}. Выберите следующий номер выше.`,
    msg: { subject: 'Просьба сделать фото при доставке', hello: 'Здравствуйте!', ask: 'Просим сделать фото при доставке указанного ниже груза.', no: 'Номер', goods: 'Груз', date: 'Дата доставки', place: 'Адрес доставки',
      redo: 'Просьба переснять документ', redoAsk: 'На присланном фото не удалось прочитать или проверить документ. Пожалуйста, сфотографируйте его ещё раз: весь документ и подпись.', redoList: 'Переснять',
      how3: 'Откройте ссылку на телефоне и сделайте три фото:', three: 'CMR с подписью или печатью получателя', late: 'Не получены документы о доставке', lateAsk: 'Мы ещё не получили документы о доставке указанного ниже груза. Пожалуйста, сфотографируйте их и отправьте нам.', lateList: 'Не получено',
      how: 'Откройте ссылку на телефоне и сделайте два фото:', one: 'Переданный груз', two: 'Накладная с подписью получателя', auto: 'Затем нажмите «Отправить». Приложение и вход не нужны.',
      damage: 'Если получатель укажет на повреждение или недостачу, сфотографируйте это на той же странице.', bye: 'Спасибо!' },
  },
  kk: {
    lang: 'Тіл', tabs: 'Жеткізілетін жүк', fallback: 'Жеткізу туралы жазба',
    badLink: 'Сілтеме жұмыс істемейді. Мерзімі өткен немесе толық көшірілмеген болуы мүмкін. Жіберген адамнан сұраңыз.', badNet: 'Жүктелмеді. Байланыс бар жерде сілтемені қайта ашыңыз.',
    cargo: 'Тапсырылған жүк', cargoHint: 'Жеткізілген жерде бүкіл жүкті суретке түсіріңіз', doc: 'Қол қойылған жүкқұжат', docHint: 'Құжат толық және қолтаңба көрінуі керек',
    cmr: 'Қол қойылған CMR', cmrHint: 'CMR толық және алушының қолы немесе мөрі көрінуі керек',
    docCheck: 'Мәтін мен қолтаңба анық көріне ме? Бұлдыр болса, қайта түсіріңіз.', ng: 'Алушы зақым немесе сан айырмасын айтса, сол жерін түсіріңіз', photoAlt: 'Түсірілген сурет',
    shoot: 'Суретке түсіру', again: 'Қайта түсіру немесе қосу', arrived: (n) => `Қабылданған сурет: ${n}`,
    sending: 'Жіберілуде', sent: 'Жіберілді', waiting: 'Байланыс күтілуде', failed: 'Жіберілмеді',
    statusWaiting: (n) => `Байланыс әлсіз. Жіберілмеген сурет: ${n}. Бетті жаппаңыз, байланыс болғанда өздігінен жіберіледі.`,
   
    doneTitle: 'Жеткізу туралы жазба қабылданды', doneText: 'Рақмет! Бетті жабуға болады.', doneRest: (n) => `Қалған жеткізу: ${n}. Жоғарыдан келесі нөмірді таңдаңыз.`,
    msg: { subject: 'Жеткізу кезінде суретке түсіру туралы өтініш', hello: 'Сәлеметсіз бе!', ask: 'Төмендегі жүкті жеткізген кезде суретке түсіруіңізді сұраймыз.', no: 'Нөмірі', goods: 'Жүк', date: 'Жеткізу күні', place: 'Жеткізу мекенжайы',
      redo: 'Құжатты қайта түсіру туралы өтініш', redoAsk: 'Жіберілген суреттен құжатты оқу немесе тексеру мүмкін болмады. Құжат пен қолтаңба толық көрінетіндей қайта түсіріңіз.', redoList: 'Қайта түсіретін құжат',
      how3: 'Сілтемені телефонда ашып, үш сурет түсіріңіз:', three: 'Алушының қолы немесе мөрі бар CMR', late: 'Жеткізу құжаттары әлі келген жоқ', lateAsk: 'Төмендегі жүктің жеткізу құжаттары бізге әлі келген жоқ. Құжаттарды суретке түсіріп жіберуіңізді сұраймыз.', lateList: 'Келмеген құжат',
      how: 'Сілтемені телефонда ашып, екі сурет түсіріңіз:', one: 'Тапсырылған жүк', two: 'Алушы қол қойған жүкқұжат', auto: 'Содан кейін «Жіберу» түймесін басыңыз. Қосымша да, кіру де қажет емес.',
      damage: 'Алушы зақым немесе сан айырмасын айтса, оны да сол бетте түсіріңіз.', bye: 'Рақмет!' },
  },
  ky: {
    lang: 'Тил', tabs: 'Жеткирилүүчү жүк', fallback: 'Жеткирүү жазуусу',
    badLink: 'Шилтеме иштебейт. Мөөнөтү бүткөн же толук көчүрүлбөй калган болушу мүмкүн. Жөнөткөн адамдан тактаңыз.', badNet: 'Жүктөлгөн жок. Байланыш бар жерде шилтемени кайра ачыңыз.',
    cargo: 'Тапшырылган жүк', cargoHint: 'Жеткирилген жерде бүт жүктү сүрөткө тартыңыз', doc: 'Кол коюлган жүк кагазы', docHint: 'Кагаз толугу менен жана кол тамга көрүнүп турсун',
    cmr: 'Кол коюлган CMR', cmrHint: 'CMR толугу менен жана алуучунун колу же мөөрү көрүнүп турсун',
    docCheck: 'Текст жана кол тамга даана көрүнөбү? Бүдөмүк болсо, кайра тартыңыз.', ng: 'Алуучу бузулууну же сан айырмасын айтса, ошол жерин тартыңыз', photoAlt: 'Тартылган сүрөт',
    shoot: 'Сүрөткө тартуу', again: 'Кайра тартуу же кошуу', arrived: (n) => `Кабыл алынган сүрөт: ${n}`,
    sending: 'Жөнөтүлүүдө', sent: 'Жөнөтүлдү', waiting: 'Байланыш күтүлүүдө', failed: 'Жөнөтүлгөн жок',
    statusWaiting: (n) => `Байланыш начар. Жөнөтүлбөгөн сүрөт: ${n}. Баракты жаппаңыз, байланыш болгондо өзү жөнөтүлөт.`,
   
    doneTitle: 'Жеткирүү жазуусу кабыл алынды', doneText: 'Рахмат! Баракты жапсаңыз болот.', doneRest: (n) => `Калган жеткирүү: ${n}. Жогорудан кийинки номерди тандаңыз.`,
    msg: { subject: 'Жеткирүүдө сүрөткө тартуу өтүнүчү', hello: 'Саламатсызбы!', ask: 'Төмөнкү жүктү жеткиргенде сүрөткө тартып берүүңүздү суранабыз.', no: 'Номери', goods: 'Жүк', date: 'Жеткирүү күнү', place: 'Жеткирүү дареги',
      redo: 'Документти кайра тартуу өтүнүчү', redoAsk: 'Жөнөтүлгөн сүрөттөн документти окуу же текшерүү мүмкүн болгон жок. Документ жана кол тамга толук көрүнгөндөй кайра тартыңыз.', redoList: 'Кайра тарта турган документ',
      how3: 'Шилтемени телефондон ачып, үч сүрөт тартыңыз:', three: 'Алуучунун колу же мөөрү бар CMR', late: 'Жеткирүү документтери келе элек', lateAsk: 'Төмөнкү жүктүн жеткирүү документтери бизге келе элек. Документтерди сүрөткө тартып жөнөтүп коюңузду суранабыз.', lateList: 'Келбеген документ',
      how: 'Шилтемени телефондон ачып, эки сүрөт тартыңыз:', one: 'Тапшырылган жүк', two: 'Алуучу кол койгон жүк кагазы', auto: 'Андан кийин «Жөнөтүү» баскычын басыңыз. Тиркеме да, кирүү да керек эмес.',
      damage: 'Алуучу бузулууну же сан айырмасын айтса, аны да ошол эле баракта тартыңыз.', bye: 'Рахмат!' },
  },
  vi: {
    lang: 'Ngôn ngữ', tabs: 'Hàng cần giao', fallback: 'Biên bản giao hàng',
    badLink: 'Liên kết này không dùng được. Có thể đã hết hạn hoặc bị cắt mất. Vui lòng hỏi lại người gửi.', badNet: 'Không tải được. Vui lòng mở lại liên kết ở nơi có sóng.',
    cargo: 'Hàng đã giao', cargoHint: 'Chụp toàn bộ hàng tại nơi giao', doc: 'Phiếu nhận hàng đã ký', docHint: 'Chụp đủ cả tờ giấy và chữ ký',
    cmr: 'CMR đã ký', cmrHint: 'Chụp đủ cả tờ CMR và chữ ký hoặc con dấu của người nhận',
    docCheck: 'Có đọc được chữ và chữ ký không? Nếu mờ, hãy chụp lại.', ng: 'Khi người nhận báo hư hỏng hoặc sai số lượng: chụp chỗ đó', photoAlt: 'Ảnh đã chụp',
    shoot: 'Chụp ảnh', again: 'Chụp lại hoặc chụp thêm', arrived: (n) => `Đã nhận ${n} ảnh`,
    sending: 'Đang gửi', sent: 'Đã gửi', waiting: 'Chờ sóng', failed: 'Chưa gửi được',
    statusWaiting: (n) => `Sóng yếu, còn ${n} ảnh. Hãy để mở trang này, ảnh sẽ tự gửi khi có sóng.`,
   
    doneTitle: 'Đã nhận biên bản giao hàng', doneText: 'Cảm ơn bạn. Bạn có thể đóng trang này.', doneRest: (n) => `Còn ${n} lô. Chọn số tiếp theo ở phía trên.`,
    msg: { subject: 'Nhờ chụp ảnh khi giao hàng', hello: 'Xin chào,', ask: 'Vui lòng chụp ảnh khi giao lô hàng dưới đây.', no: 'Số', goods: 'Hàng hóa', date: 'Ngày giao dự kiến', place: 'Địa chỉ giao',
      redo: 'Nhờ chụp lại chứng từ', redoAsk: 'Chúng tôi không đọc hoặc xác nhận được chứng từ trong ảnh bạn gửi. Vui lòng chụp lại, thấy rõ cả tờ chứng từ và chữ ký.', redoList: 'Chụp lại',
      how3: 'Mở liên kết này trên điện thoại và chụp ba ảnh:', three: 'CMR có chữ ký hoặc con dấu của người nhận', late: 'Chưa nhận được chứng từ giao hàng', lateAsk: 'Chúng tôi chưa nhận được chứng từ giao hàng của lô hàng dưới đây. Vui lòng chụp ảnh chứng từ và gửi cho chúng tôi.', lateList: 'Chưa nhận',
      how: 'Mở liên kết này trên điện thoại và chụp hai ảnh:', one: 'Hàng đã giao', two: 'Phiếu nhận hàng có chữ ký người nhận', auto: 'Sau đó bấm “Gửi”. Không cần cài ứng dụng hay đăng nhập.',
      damage: 'Nếu người nhận báo hư hỏng hoặc sai số lượng, hãy chụp chỗ đó trên cùng trang này.', bye: 'Cảm ơn.' },
  },
};
