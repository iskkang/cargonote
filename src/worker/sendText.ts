import type { DriverLang } from './driverText';

/** 送信前の確認から完了までの言葉。作業者の画面は日本語、ドライバーの画面は選んだ言語で出す。 */
export interface SendText {
  ready: string; remove: string; idle: string; none: string; button: (n: number) => string;
  ask: (n: number) => string; missing: (what: string) => string; yes: string; no: string;
  busy: string; step: (i: number, n: number) => string;
  ok: string; okText: (n: number) => string; okBtn: string;
  left: (n: number) => string; leftText: string; retry: string; later: string;
  end: string; endText: string; more: string;
}
export const SEND_TEXT: Record<DriverLang, SendText> = {
  ja: {
    ready: '未送信', remove: 'この写真を消す', idle: '撮り終えたら「送信する」を押してください。', none: '写真を撮ると送信できます', button: (n) => `送信する(${n}枚)`,
    ask: (n) => `${n}枚の写真を送信しますか?`, missing: (w) => `「${w}」の写真がまだありません。`, yes: 'はい、送信する', no: 'いいえ',
    busy: '送信しています', step: (i, n) => `${n}枚中 ${i}枚目。画面を閉じずにお待ちください。`,
    ok: '問題なく送信できました', okText: (n) => `${n}枚の写真が届きました。`, okBtn: '確認',
    left: (n) => `${n}枚を送信できませんでした`, leftText: '写真はこの端末に残っています。電波の届く場所で、もう一度送信してください。', retry: 'もう一度送信する', later: '画面に戻る',
    end: '送信が完了しました', endText: 'この画面は閉じてかまいません。', more: '続けて写真を撮る',
  },
  en: {
    ready: 'Not sent yet', remove: 'Remove this photo', idle: 'When finished, press Send.', none: 'Take a photo first', button: (n) => `Send (${n})`,
    ask: (n) => (n === 1 ? 'Send 1 photo?' : `Send ${n} photos?`), missing: (w) => `No photo yet: ${w}.`, yes: 'Yes, send', no: 'No',
    busy: 'Sending', step: (i, n) => `Photo ${i} of ${n}. Please keep this page open.`,
    ok: 'Sent successfully', okText: (n) => `Photos received: ${n}`, okBtn: 'OK',
    left: (n) => `Photos not sent: ${n}`, leftText: 'They are kept on this phone. Please send again where you have a signal.', retry: 'Send again', later: 'Go back',
    end: 'All done', endText: 'You can close this page.', more: 'Take more photos',
  },
  ru: {
    ready: 'Не отправлено', remove: 'Удалить это фото', idle: 'Когда закончите, нажмите «Отправить».', none: 'Сначала сделайте фото', button: (n) => `Отправить (${n})`,
    ask: (n) => `Отправить фото (${n})?`, missing: (w) => `Ещё нет фото: ${w}.`, yes: 'Да, отправить', no: 'Нет',
    busy: 'Идёт отправка', step: (i, n) => `Фото ${i} из ${n}. Не закрывайте страницу.`,
    ok: 'Успешно отправлено', okText: (n) => `Получено фото: ${n}`, okBtn: 'ОК',
    left: (n) => `Не отправлено фото: ${n}`, leftText: 'Они сохранены в телефоне. Отправьте ещё раз там, где есть связь.', retry: 'Отправить ещё раз', later: 'Вернуться',
    end: 'Готово', endText: 'Страницу можно закрыть.', more: 'Сделать ещё фото',
  },
  kk: {
    ready: 'Әлі жіберілмеді', remove: 'Бұл суретті өшіру', idle: 'Аяқтаған соң «Жіберу» түймесін басыңыз.', none: 'Алдымен суретке түсіріңіз', button: (n) => `Жіберу (${n})`,
    ask: (n) => `${n} суретті жібересіз бе?`, missing: (w) => `Әлі сурет жоқ: ${w}.`, yes: 'Иә, жіберу', no: 'Жоқ',
    busy: 'Жіберілуде', step: (i, n) => `Сурет: ${i} / ${n}. Бетті жаппаңыз.`,
    ok: 'Сәтті жіберілді', okText: (n) => `Қабылданған сурет: ${n}`, okBtn: 'ОК',
    left: (n) => `Жіберілмеген сурет: ${n}`, leftText: 'Суреттер телефонда сақталды. Байланыс бар жерде қайта жіберіңіз.', retry: 'Қайта жіберу', later: 'Артқа',
    end: 'Дайын', endText: 'Бетті жабуға болады.', more: 'Тағы суретке түсіру',
  },
  ky: {
    ready: 'Азырынча жөнөтүлгөн жок', remove: 'Бул сүрөттү өчүрүү', idle: 'Бүткөндөн кийин «Жөнөтүү» баскычын басыңыз.', none: 'Адегенде сүрөткө тартыңыз', button: (n) => `Жөнөтүү (${n})`,
    ask: (n) => `${n} сүрөттү жөнөтөсүзбү?`, missing: (w) => `Азырынча сүрөт жок: ${w}.`, yes: 'Ооба, жөнөтүү', no: 'Жок',
    busy: 'Жөнөтүлүүдө', step: (i, n) => `Сүрөт: ${i} / ${n}. Баракты жаппаңыз.`,
    ok: 'Ийгиликтүү жөнөтүлдү', okText: (n) => `Кабыл алынган сүрөт: ${n}`, okBtn: 'ОК',
    left: (n) => `Жөнөтүлбөгөн сүрөт: ${n}`, leftText: 'Сүрөттөр телефондо сакталды. Байланыш бар жерде кайра жөнөтүңүз.', retry: 'Кайра жөнөтүү', later: 'Артка',
    end: 'Даяр', endText: 'Баракты жапсаңыз болот.', more: 'Дагы сүрөткө тартуу',
  },
  zh: {
    ready: '未发送', remove: '删除此照片', idle: '拍完后请点击“发送”。', none: '请先拍照', button: (n) => `发送(${n}张)`,
    ask: (n) => `要发送 ${n} 张照片吗?`, missing: (w) => `还没有“${w}”的照片。`, yes: '是,发送', no: '否',
    busy: '正在发送', step: (i, n) => `第 ${i} 张,共 ${n} 张。请不要关闭页面。`,
    ok: '发送成功', okText: (n) => `已收到 ${n} 张照片。`, okBtn: '确定',
    left: (n) => `${n} 张照片未能发送`, leftText: '照片已保存在本机。请在有信号的地方重新发送。', retry: '重新发送', later: '返回',
    end: '已完成', endText: '可以关闭此页面。', more: '继续拍照',
  },
  ko: {
    ready: '전송 전', remove: '이 사진 지우기', idle: '다 찍으셨으면 「전송」을 눌러 주세요.', none: '사진을 찍으면 전송할 수 있습니다', button: (n) => `전송 (${n}장)`,
    ask: (n) => `사진 ${n}장을 보내시겠습니까?`, missing: (w) => `「${w}」 사진이 아직 없습니다.`, yes: '예, 전송', no: '아니요',
    busy: '전송하고 있습니다', step: (i, n) => `${n}장 중 ${i}장째입니다. 화면을 닫지 마세요.`,
    ok: '문제없이 올라갔습니다', okText: (n) => `사진 ${n}장이 도착했습니다.`, okBtn: '확인',
    left: (n) => `${n}장을 보내지 못했습니다`, leftText: '사진은 이 휴대폰에 남아 있습니다. 전파가 잡히는 곳에서 다시 보내 주세요.', retry: '다시 전송', later: '돌아가기',
    end: '전송이 끝났습니다', endText: '이 화면은 닫으셔도 됩니다.', more: '사진 더 찍기',
  },
  vi: {
    ready: 'Chưa gửi', remove: 'Xóa ảnh này', idle: 'Chụp xong, hãy bấm “Gửi”.', none: 'Hãy chụp ảnh trước', button: (n) => `Gửi (${n} ảnh)`,
    ask: (n) => `Gửi ${n} ảnh?`, missing: (w) => `Chưa có ảnh: ${w}.`, yes: 'Có, gửi', no: 'Không',
    busy: 'Đang gửi', step: (i, n) => `Ảnh ${i} trên ${n}. Vui lòng không đóng trang.`,
    ok: 'Đã gửi thành công', okText: (n) => `Đã nhận ${n} ảnh.`, okBtn: 'OK',
    left: (n) => `Còn ${n} ảnh chưa gửi được`, leftText: 'Ảnh vẫn được giữ trên điện thoại. Hãy gửi lại ở nơi có sóng.', retry: 'Gửi lại', later: 'Quay lại',
    end: 'Đã xong', endText: 'Bạn có thể đóng trang này.', more: 'Chụp thêm ảnh',
  },
};
