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
  cargo: string; cargoHint: string; doc: string; docHint: string; docCheck: string; ng: string; photoAlt: string;
  shoot: string; again: string; arrived: (n: number) => string;
  sending: string; sent: string; waiting: string; failed: string;
  statusFailed: string; statusWaiting: (n: number) => string; statusBusy: (n: number) => string; statusIdle: string;
  doneTitle: string; doneText: string; doneRest: (n: number) => string;
  msg: { subject: string; hello: string; ask: string; no: string; goods: string; date: string; place: string; how: string; one: string; two: string; auto: string; damage: string; bye: string };
}

export const DRIVER_TEXT: Record<DriverLang, DriverText> = {
  ja: {
    lang: '言語', tabs: '配達する貨物', fallback: '配達の記録',
    badLink: 'このリンクは使えません。期限が切れているか、リンクが途中で切れている可能性があります。依頼元へご確認ください。',
    badNet: '読み込めませんでした。電波の届く場所で、もう一度リンクを開いてください。',
    cargo: '引き渡した荷物', cargoHint: '届け先に置いた状態で、全体を撮ってください', doc: 'サイン済みの受領書', docHint: '書類全体とサインが入るように撮ってください',
    docCheck: '文字とサインは読めますか。ぼやけていたら撮り直してください。', ng: '傷・数量違いを指摘されたとき、その箇所を撮る', photoAlt: '撮った写真',
    shoot: '撮影する', again: '撮り直す・追加で撮る', arrived: (n) => `${n}枚 届いています`,
    sending: '送信中', sent: '送信済み', waiting: '電波待ち', failed: '送れませんでした',
    statusFailed: '送れなかった写真があります。もう一度撮ってください。', statusWaiting: (n) => `電波が弱いため${n}枚が残っています。つながったときに、この画面を開いていれば自動で送ります。`,
    statusBusy: (n) => `あと${n}枚を送信しています。画面を閉じずにお待ちください。`, statusIdle: '撮った写真は自動で届きます。送信の操作はありません。',
    doneTitle: '配達の記録が届きました', doneText: 'お疲れさまでした。このまま画面を閉じてください。', doneRest: (n) => `残り${n}件です。上の番号を選んで続けてください。`,
    msg: { subject: '配達時の撮影のお願い', hello: '配送ご担当者様\n\nお世話になっております。', ask: '下記貨物の配達時に、写真の撮影をお願いいたします。', no: '番号', goods: '貨物', date: '配送予定日', place: 'お届け先',
      how: '下のリンクをスマートフォンで開き、次の2つを撮るだけです。', one: '引き渡した荷物', two: '受取サインの入った受領書', auto: '撮った写真は自動で届きます。アプリの登録やログイン、送信の操作は不要です。',
      damage: '傷や数量違いを指摘されたときは、同じ画面からその箇所もお撮りください。', bye: 'よろしくお願いいたします。' },
  },
  en: {
    lang: 'Language', tabs: 'Cargo to deliver', fallback: 'Delivery record',
    badLink: 'This link does not work. It may have expired or been cut off. Please check with the person who sent it.',
    badNet: 'Could not load. Please open the link again where you have a signal.',
    cargo: 'Delivered cargo', cargoHint: 'Take a photo of all the cargo at the delivery point', doc: 'Signed receipt', docHint: 'Show the whole document and the signature',
    docCheck: 'Can you read the text and signature? If blurry, take it again.', ng: 'Receiver reports damage or wrong quantity: take a photo', photoAlt: 'Photo taken',
    shoot: 'Take photo', again: 'Retake or add a photo', arrived: (n) => `Photos received: ${n}`,
    sending: 'Sending', sent: 'Sent', waiting: 'Waiting for signal', failed: 'Not sent',
    statusFailed: 'Some photos were not sent. Please take them again.', statusWaiting: (n) => `Weak signal. Photos waiting: ${n}. Keep this page open and they will be sent automatically.`,
    statusBusy: (n) => `Sending. Photos left: ${n}. Please keep this page open.`, statusIdle: 'Photos are sent automatically. There is no send button.',
    doneTitle: 'Delivery record received', doneText: 'Thank you. You can close this page.', doneRest: (n) => `Deliveries left: ${n}. Choose the next number above.`,
    msg: { subject: 'Request for delivery photos', hello: 'Hello,', ask: 'Please take photos when you deliver the cargo below.', no: 'No.', goods: 'Cargo', date: 'Delivery date', place: 'Deliver to',
      how: 'Open this link on your phone and take two photos:', one: 'The delivered cargo', two: 'The receipt signed by the receiver', auto: 'Photos are sent automatically. No app, login or send button is needed.',
      damage: 'If the receiver reports damage or a wrong quantity, please photograph that too on the same page.', bye: 'Thank you.' },
  },
  zh: {
    lang: '语言', tabs: '要配送的货物', fallback: '送货记录',
    badLink: '此链接无法使用。可能已过期或链接不完整,请与发送人确认。', badNet: '无法加载。请在有信号的地方重新打开链接。',
    cargo: '已交付的货物', cargoHint: '货物放到收货地点后,拍下全部货物', doc: '已签字的签收单', docHint: '请拍到整张单据和签字',
    docCheck: '文字和签字能看清吗?如果模糊,请重拍。', ng: '收货人指出破损或数量不符时,拍下该处', photoAlt: '已拍照片',
    shoot: '拍照', again: '重拍或补拍', arrived: (n) => `已收到 ${n} 张`,
    sending: '发送中', sent: '已发送', waiting: '等待信号', failed: '发送失败',
    statusFailed: '有照片未能发送,请重新拍摄。', statusWaiting: (n) => `信号较弱,还有 ${n} 张未发送。请保持此页面打开,恢复信号后会自动发送。`,
    statusBusy: (n) => `正在发送,还剩 ${n} 张。请不要关闭页面。`, statusIdle: '照片会自动发送,无需点击发送。',
    doneTitle: '已收到送货记录', doneText: '辛苦了,可以关闭此页面。', doneRest: (n) => `还剩 ${n} 件,请在上方选择编号继续。`,
    msg: { subject: '送货拍照请求', hello: '您好,', ask: '请在交付以下货物时协助拍照。', no: '编号', goods: '货物', date: '预计送货日', place: '收货地址',
      how: '请用手机打开以下链接,拍两张照片即可:', one: '已交付的货物', two: '收货人签字的签收单', auto: '照片会自动发送,无需安装应用、登录或点击发送。',
      damage: '如收货人指出破损或数量不符,请在同一页面拍下该处。', bye: '谢谢。' },
  },
  ko: {
    lang: '언어', tabs: '배송할 화물', fallback: '배송 기록',
    badLink: '사용할 수 없는 링크입니다. 기한이 지났거나 링크가 잘렸을 수 있습니다. 보낸 분께 확인해 주세요.', badNet: '불러오지 못했습니다. 전파가 잡히는 곳에서 링크를 다시 열어 주세요.',
    cargo: '넘겨준 화물', cargoHint: '배송지에 내려놓은 상태로 전체를 찍어 주세요', doc: '사인 받은 인수증', docHint: '서류 전체와 사인이 나오게 찍어 주세요',
    docCheck: '글자와 사인이 잘 보이나요? 흐리면 다시 찍어 주세요.', ng: '파손·수량 차이를 지적받으면 그 부분 찍기', photoAlt: '찍은 사진',
    shoot: '사진 찍기', again: '다시 찍기 · 더 찍기', arrived: (n) => `${n}장 도착`,
    sending: '보내는 중', sent: '전송 완료', waiting: '전파 대기', failed: '전송 실패',
    statusFailed: '보내지 못한 사진이 있습니다. 다시 찍어 주세요.', statusWaiting: (n) => `전파가 약해 ${n}장이 남아 있습니다. 이 화면을 열어 두면 연결될 때 자동으로 보냅니다.`,
    statusBusy: (n) => `${n}장을 보내는 중입니다. 화면을 닫지 마세요.`, statusIdle: '찍은 사진은 자동으로 올라갑니다. 전송 버튼은 없습니다.',
    doneTitle: '배송 기록이 도착했습니다', doneText: '수고하셨습니다. 화면을 닫으셔도 됩니다.', doneRest: (n) => `${n}건 남았습니다. 위에서 번호를 골라 계속해 주세요.`,
    msg: { subject: '배송 사진 촬영 요청', hello: '안녕하세요.', ask: '아래 화물을 배송하실 때 사진 촬영을 부탁드립니다.', no: '번호', goods: '화물', date: '배송 예정일', place: '배송지',
      how: '휴대폰으로 아래 링크를 열어 두 가지만 찍어 주세요.', one: '넘겨준 화물', two: '받는 분이 사인한 인수증', auto: '찍은 사진은 자동으로 올라갑니다. 앱 설치, 로그인, 전송 버튼이 필요 없습니다.',
      damage: '파손이나 수량 차이를 지적받으면 같은 화면에서 그 부분도 찍어 주세요.', bye: '감사합니다.' },
  },
  ru: {
    lang: 'Язык', tabs: 'Груз для доставки', fallback: 'Запись о доставке',
    badLink: 'Ссылка не работает. Возможно, истёк срок или она скопирована не полностью. Уточните у отправителя.', badNet: 'Не удалось загрузить. Откройте ссылку ещё раз там, где есть связь.',
    cargo: 'Переданный груз', cargoHint: 'Сфотографируйте весь груз на месте доставки', doc: 'Подписанная накладная', docHint: 'В кадре должны быть весь документ и подпись',
    docCheck: 'Текст и подпись читаются? Если фото размыто, сделайте новое.', ng: 'Получатель указал на повреждение или недостачу: сделать фото', photoAlt: 'Сделанное фото',
    shoot: 'Сделать фото', again: 'Переснять или добавить фото', arrived: (n) => `Получено фото: ${n}`,
    sending: 'Отправка', sent: 'Отправлено', waiting: 'Ждём связь', failed: 'Не отправлено',
    statusFailed: 'Некоторые фото не отправлены. Сделайте их ещё раз.', statusWaiting: (n) => `Слабая связь. Не отправлено фото: ${n}. Не закрывайте страницу, они отправятся автоматически.`,
    statusBusy: (n) => `Идёт отправка. Осталось фото: ${n}. Не закрывайте страницу.`, statusIdle: 'Фото отправляются автоматически. Нажимать «отправить» не нужно.',
    doneTitle: 'Запись о доставке получена', doneText: 'Спасибо! Страницу можно закрыть.', doneRest: (n) => `Осталось доставок: ${n}. Выберите следующий номер выше.`,
    msg: { subject: 'Просьба сделать фото при доставке', hello: 'Здравствуйте!', ask: 'Просим сделать фото при доставке указанного ниже груза.', no: 'Номер', goods: 'Груз', date: 'Дата доставки', place: 'Адрес доставки',
      how: 'Откройте ссылку на телефоне и сделайте два фото:', one: 'Переданный груз', two: 'Накладная с подписью получателя', auto: 'Фото отправляются автоматически. Приложение, вход и кнопка отправки не нужны.',
      damage: 'Если получатель укажет на повреждение или недостачу, сфотографируйте это на той же странице.', bye: 'Спасибо!' },
  },
  kk: {
    lang: 'Тіл', tabs: 'Жеткізілетін жүк', fallback: 'Жеткізу туралы жазба',
    badLink: 'Сілтеме жұмыс істемейді. Мерзімі өткен немесе толық көшірілмеген болуы мүмкін. Жіберген адамнан сұраңыз.', badNet: 'Жүктелмеді. Байланыс бар жерде сілтемені қайта ашыңыз.',
    cargo: 'Тапсырылған жүк', cargoHint: 'Жеткізілген жерде бүкіл жүкті суретке түсіріңіз', doc: 'Қол қойылған жүкқұжат', docHint: 'Құжат толық және қолтаңба көрінуі керек',
    docCheck: 'Мәтін мен қолтаңба анық көріне ме? Бұлдыр болса, қайта түсіріңіз.', ng: 'Алушы зақым немесе сан айырмасын айтса, сол жерін түсіріңіз', photoAlt: 'Түсірілген сурет',
    shoot: 'Суретке түсіру', again: 'Қайта түсіру немесе қосу', arrived: (n) => `Қабылданған сурет: ${n}`,
    sending: 'Жіберілуде', sent: 'Жіберілді', waiting: 'Байланыс күтілуде', failed: 'Жіберілмеді',
    statusFailed: 'Кейбір суреттер жіберілмеді. Қайта түсіріңіз.', statusWaiting: (n) => `Байланыс әлсіз. Жіберілмеген сурет: ${n}. Бетті жаппаңыз, байланыс болғанда өздігінен жіберіледі.`,
    statusBusy: (n) => `Жіберілуде. Қалған сурет: ${n}. Бетті жаппаңыз.`, statusIdle: 'Суреттер өздігінен жіберіледі. Жіберу батырмасы жоқ.',
    doneTitle: 'Жеткізу туралы жазба қабылданды', doneText: 'Рақмет! Бетті жабуға болады.', doneRest: (n) => `Қалған жеткізу: ${n}. Жоғарыдан келесі нөмірді таңдаңыз.`,
    msg: { subject: 'Жеткізу кезінде суретке түсіру туралы өтініш', hello: 'Сәлеметсіз бе!', ask: 'Төмендегі жүкті жеткізген кезде суретке түсіруіңізді сұраймыз.', no: 'Нөмірі', goods: 'Жүк', date: 'Жеткізу күні', place: 'Жеткізу мекенжайы',
      how: 'Сілтемені телефонда ашып, екі сурет түсіріңіз:', one: 'Тапсырылған жүк', two: 'Алушы қол қойған жүкқұжат', auto: 'Суреттер өздігінен жіберіледі. Қосымша, кіру және жіберу батырмасы қажет емес.',
      damage: 'Алушы зақым немесе сан айырмасын айтса, оны да сол бетте түсіріңіз.', bye: 'Рақмет!' },
  },
  ky: {
    lang: 'Тил', tabs: 'Жеткирилүүчү жүк', fallback: 'Жеткирүү жазуусу',
    badLink: 'Шилтеме иштебейт. Мөөнөтү бүткөн же толук көчүрүлбөй калган болушу мүмкүн. Жөнөткөн адамдан тактаңыз.', badNet: 'Жүктөлгөн жок. Байланыш бар жерде шилтемени кайра ачыңыз.',
    cargo: 'Тапшырылган жүк', cargoHint: 'Жеткирилген жерде бүт жүктү сүрөткө тартыңыз', doc: 'Кол коюлган жүк кагазы', docHint: 'Кагаз толугу менен жана кол тамга көрүнүп турсун',
    docCheck: 'Текст жана кол тамга даана көрүнөбү? Бүдөмүк болсо, кайра тартыңыз.', ng: 'Алуучу бузулууну же сан айырмасын айтса, ошол жерин тартыңыз', photoAlt: 'Тартылган сүрөт',
    shoot: 'Сүрөткө тартуу', again: 'Кайра тартуу же кошуу', arrived: (n) => `Кабыл алынган сүрөт: ${n}`,
    sending: 'Жөнөтүлүүдө', sent: 'Жөнөтүлдү', waiting: 'Байланыш күтүлүүдө', failed: 'Жөнөтүлгөн жок',
    statusFailed: 'Айрым сүрөттөр жөнөтүлгөн жок. Кайра тартыңыз.', statusWaiting: (n) => `Байланыш начар. Жөнөтүлбөгөн сүрөт: ${n}. Баракты жаппаңыз, байланыш болгондо өзү жөнөтүлөт.`,
    statusBusy: (n) => `Жөнөтүлүүдө. Калган сүрөт: ${n}. Баракты жаппаңыз.`, statusIdle: 'Сүрөттөр өзү жөнөтүлөт. Жөнөтүү баскычы жок.',
    doneTitle: 'Жеткирүү жазуусу кабыл алынды', doneText: 'Рахмат! Баракты жапсаңыз болот.', doneRest: (n) => `Калган жеткирүү: ${n}. Жогорудан кийинки номерди тандаңыз.`,
    msg: { subject: 'Жеткирүүдө сүрөткө тартуу өтүнүчү', hello: 'Саламатсызбы!', ask: 'Төмөнкү жүктү жеткиргенде сүрөткө тартып берүүңүздү суранабыз.', no: 'Номери', goods: 'Жүк', date: 'Жеткирүү күнү', place: 'Жеткирүү дареги',
      how: 'Шилтемени телефондон ачып, эки сүрөт тартыңыз:', one: 'Тапшырылган жүк', two: 'Алуучу кол койгон жүк кагазы', auto: 'Сүрөттөр өзү жөнөтүлөт. Тиркеме, кирүү жана жөнөтүү баскычы керек эмес.',
      damage: 'Алуучу бузулууну же сан айырмасын айтса, аны да ошол эле баракта тартыңыз.', bye: 'Рахмат!' },
  },
  vi: {
    lang: 'Ngôn ngữ', tabs: 'Hàng cần giao', fallback: 'Biên bản giao hàng',
    badLink: 'Liên kết này không dùng được. Có thể đã hết hạn hoặc bị cắt mất. Vui lòng hỏi lại người gửi.', badNet: 'Không tải được. Vui lòng mở lại liên kết ở nơi có sóng.',
    cargo: 'Hàng đã giao', cargoHint: 'Chụp toàn bộ hàng tại nơi giao', doc: 'Phiếu nhận hàng đã ký', docHint: 'Chụp đủ cả tờ giấy và chữ ký',
    docCheck: 'Có đọc được chữ và chữ ký không? Nếu mờ, hãy chụp lại.', ng: 'Khi người nhận báo hư hỏng hoặc sai số lượng: chụp chỗ đó', photoAlt: 'Ảnh đã chụp',
    shoot: 'Chụp ảnh', again: 'Chụp lại hoặc chụp thêm', arrived: (n) => `Đã nhận ${n} ảnh`,
    sending: 'Đang gửi', sent: 'Đã gửi', waiting: 'Chờ sóng', failed: 'Chưa gửi được',
    statusFailed: 'Có ảnh chưa gửi được. Vui lòng chụp lại.', statusWaiting: (n) => `Sóng yếu, còn ${n} ảnh. Hãy để mở trang này, ảnh sẽ tự gửi khi có sóng.`,
    statusBusy: (n) => `Đang gửi, còn ${n} ảnh. Vui lòng không đóng trang.`, statusIdle: 'Ảnh được gửi tự động, không cần bấm gửi.',
    doneTitle: 'Đã nhận biên bản giao hàng', doneText: 'Cảm ơn bạn. Bạn có thể đóng trang này.', doneRest: (n) => `Còn ${n} lô. Chọn số tiếp theo ở phía trên.`,
    msg: { subject: 'Nhờ chụp ảnh khi giao hàng', hello: 'Xin chào,', ask: 'Vui lòng chụp ảnh khi giao lô hàng dưới đây.', no: 'Số', goods: 'Hàng hóa', date: 'Ngày giao dự kiến', place: 'Địa chỉ giao',
      how: 'Mở liên kết này trên điện thoại và chụp hai ảnh:', one: 'Hàng đã giao', two: 'Phiếu nhận hàng có chữ ký người nhận', auto: 'Ảnh được gửi tự động. Không cần cài ứng dụng, đăng nhập hay bấm gửi.',
      damage: 'Nếu người nhận báo hư hỏng hoặc sai số lượng, hãy chụp chỗ đó trên cùng trang này.', bye: 'Cảm ơn.' },
  },
};
