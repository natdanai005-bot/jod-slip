// อ่านข้อความ OCR จากสลิปไทย แล้วแยกเป็นยอด วันที่ ผู้รับ เลขอ้างอิง
(function (root) {
  const MON = [/^ม\.?ค/, /^ก\.?พ/, /^มี\.?ค/, /^เม\.?ย/, /^พ\.?ค/, /^มิ\.?ย/, /^ก\.?ค/, /^ส\.?ค/, /^ก\.?ย/, /^ต\.?ค/, /^พ\.?ย/, /^ธ\.?ค/];
  const ENG = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const p2 = n => String(n).padStart(2, '0');
  // OCR ภาษาไทยมักแทรกช่องว่างระหว่างตัวอักษร
  const T = '\u0E00-\u0E7F';
  const join = s => s.replace(new RegExp('([' + T + '.]) +(?=[' + T + '])', 'g'), '$1');
  const squash = s => s.replace(/\s+/g, '');
  // วรรณยุกต์/สระบนล่างหลุดง่าย จึงเทียบคำสำคัญแบบตัดเครื่องหมายทิ้งทั้งสองฝั่ง
  const bare = s => s.replace(/\u0E4D?\u0E32|\u0E33/g, 'า').replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '');
  const has = (s, re) => new RegExp(bare(re.source), 'i').test(bare(squash(s)));
  const tidy = s => s.replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, '$1\u0E33').replace(/\.[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]+/g, '.');
  const digits = s => s.replace(/[๐-๙]/g, c => c.charCodeAt(0) - 0x0E50);
  function month(s) {
    s = s.replace(/\s/g, '');
    let i = FULL.findIndex(f => s.startsWith(f)); if (i >= 0) return i + 1;
    i = ENG.indexOf(s.slice(0, 3).toLowerCase()); if (i >= 0) return i + 1;
    return MON.findIndex(r => r.test(s)) + 1;
  }
  function year(y, thai) {
    y = +y;
    if (y > 2400) return y - 543;
    if (y > 1000) return y;
    return thai || y >= 60 ? y + 2500 - 543 : y + 2000;
  }
  function findDate(t) {
    let m, r = new RegExp('(\\d{1,2})[ \\t]*([' + T + '][' + T + '. ]{1,14}|[A-Za-z]{3,9}\\.?)[ \\t,]*(\\d{4}|\\d{2})(?!\\d)', 'g');
    while ((m = r.exec(t))) {
      const mo = month(m[2]);
      if (mo && +m[1] >= 1 && +m[1] <= 31) return year(m[3], /[\u0E00-\u0E7F]/.test(m[2])) + '-' + p2(mo) + '-' + p2(m[1]);
    }
    m = /(?:^|\D)(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/.exec(t);
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return year(m[3], false) + '-' + p2(m[2]) + '-' + p2(m[1]);
    return '';
  }
  const MONEY = /(?:^|[^\d.,/:-])(\d{1,3}(?:,\d{3})+|\d+)\s?\.\s?(\d{2})(?![\d.])/g;
  const money = s => [...s.matchAll(MONEY)].map(m => +(m[1].replace(/,/g, '') + '.' + m[2]));
  const TITLE = /(?:นางสาว|น\.?ส\.|นาย|นาง|ด\.?[ชญ]\.|บริษัท|บจก|บมจ|หจก|ร้าน|MR\.?\s|MRS\.?\s|MISS\s|MS\.?\s)/i;
  const LABEL = /^(?:จาก|ไปยัง|ไปที่|ผู้รับเงิน|ผู้รับ|ผู้โอน|ถึง|from|to)(?=[\s:]|นาย|นาง|น\.|บ|ร้าน|$)\s*:?\s*/i;
  const NOISE = /ธนาคาร|พร้อมเพย์|promptpay|รหัส|เลขที่|อ้างอิง|ค่าธรรมเนียม|จำนวน|สำเร็จ|bank|x{2,}|ref|\d{4,}/i;
  function names(lines) {
    const got = [], add = (n, i, w) => { n = n.replace(/^[^A-Za-z\u0E00-\u0E7F]+/, '').replace(/\s+[xX*\d-]{4,}.*$/, '').trim(); if (n.length > 2 && !NOISE.test(n) && !got.some(g => g.i === i)) got.push({ n, i, w }); };
    let to = '', from = '';
    lines.forEach((l, i) => {
      const lab = LABEL.exec(l);
      if (lab) {
        // ป้าย จาก/ไปยัง อ่านมาเป็นคอลัมน์ติดกัน: ใช้ลำดับชื่อแทน
        const only = x => /^(?:จาก|ไปยัง|ไปที่|ผู้รับเงิน|ผู้รับ|ผู้โอน|ถึง|from|to)\s*:?$/i.test((x || '').trim());
        if (only(l) && (only(lines[i + 1]) || only(lines[i - 1]))) return;
        const rest = l.slice(lab[0].length).trim() || (lines[i + 1] || ''), isTo = /ไป|รับ|ถึง|to/i.test(lab[0]);
        if (rest.length > 2 && !NOISE.test(rest)) { if (isTo) to = to || rest; else from = from || rest; }
      }
      const k = l.search(TITLE); if (k >= 0 && k < 14) add(l.slice(k), i);
    });
    if (!from && got[0]) from = got[0].n;
    if (!to) { const k = got.findIndex(g => g.n === from || from.includes(g.n)), x = got.slice(k + 1); to = x[0] ? x[0].n : ''; if (!to && got.length === 1 && from === got[0].n) { to = from; from = ''; } }
    return { from, to };
  }
  const BANKS = [['004', /กสิกร|kbank|kasikorn/], ['014', /ไทยพาณิชย์|scb|siamcommercial/], ['002', /กรุงเทพ(?!มหานคร)|bangkokbank|bbl/], ['006', /กรุงไทย|krungthai|ktb/], ['025', /กรุงศรี|krungsri|ayudhya/], ['011', /ทหารไทย|ธนชาต|ทีทีบี|ttb/], ['030', /ออมสิน|gsb|governmentsavings/], ['034', /ธ\.?ก\.?ส|เพื่อการเกษตร|baac/], ['033', /อาคารสงเคราะห์|ธอส|ghb/], ['024', /ยูโอบี|uob/], ['022', /ซีไอเอ็มบี|cimb/], ['073', /แลนด์แอนด์|lhbank/], ['069', /เกียรตินาคิน|kkp/], ['067', /ทิสโก้|tisco/], ['066', /อิสลามแห่ง/], ['071', /ไทยเครดิต/], ['pp', /พร้อมเพย์|promptpay/]];
  // ธนาคารที่พิมพ์บนสลิปตามลำดับบรรทัด ปกติผู้โอนมาก่อนผู้รับ
  const banksIn = lines => lines.map(l => { const b = BANKS.find(b => has(l, b[1])); return b && b[0]; }).filter(Boolean);
  function parse(raw) {
    const orig = tidy(digits(raw)).split('\n').map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean), lines = orig.map(join), t = lines.join('\n'), flat = squash(t);
    // ต้องมีหลักฐานว่าจ่ายสำเร็จแล้ว ไม่ใช่ QR หรือใบแจ้งยอดที่รอจ่าย
    const done = has(flat, /สำเร็จ|successful|completed|e-?slip|สลิป/) && !has(flat, /ไม่สำเร็จ|unsuccessful/);
    const ask = has(flat, /สแกนเพื่อ|สแกนqr|scanto|scanqr|qrพร้อมเพย์|thaiqrpayment|ยอดที่ต้องชำระ|ต้องชำระ|ครบกำหนด|กรุณาชำระ|รอชำระ|เพื่อชำระ|duedate|amountdue/);
    let amount = 0, labeled = false, fee = 0;
    lines.forEach((l, i) => {
      const s = squash(l);
      const next = lines[i + 1] || '';
      if (has(s, /ค่าธรรม|fee/)) { fee = money(l)[0] ?? (has(next, /จำนวน|ยอด/) ? 0 : (i && has(lines[i - 1], /จำนวน|ยอด|amount/) && !money(lines[i - 1]).length) ? 0 : money(l)[0] ?? money(next)[0] ?? 0); return; }
      if (!amount && has(s, /จำนวน|ยอดเงิน|ยอดโอน|ยอดชำระ|amount/)) {
        const v = money(l)[0] ?? (has(next, /ค่าธรรม|fee/) ? undefined : money(next)[0]);
        if (v > 0) { amount = v; labeled = true; }
      }
    });
    // สลิปที่อ่านมาเป็นคอลัมน์: ป้าย จำนวนเงิน, ค่าธรรมเนียม มาก่อน แล้วค่อยเป็นตัวเลขตามลำดับ
    if (!amount) {
      const i = lines.findIndex((l, i) => has(l, /จำนวน|ยอดเงิน|ยอดโอน|ยอดชำระ|amount/) && !money(l).length && has(lines[i + 1] || '', /ค่าธรรม|fee/) && !money(lines[i + 1] || '').length);
      if (i >= 0) { const v = lines.slice(i + 2, i + 8).filter(l => !has(l, /คงเหลือ|balance/)).flatMap(money); if (v[0] > 0) { amount = v[0]; fee = v[1] || 0; labeled = true; } }
    }
    if (!amount) {
      const c = lines.filter(l => !has(l, /ค่าธรรม|fee|คงเหลือ|balance/)).flatMap(money).filter(v => v > 0);
      const u = [...new Set(c)]; amount = u.length ? Math.max(...u) : 0; labeled = u.length === 1;
    }
    const date = findDate(t), tm = /(?:^|\D)([01]?\d|2[0-3])\s?[:.]\s?([0-5]\d)(?=\s*(?:น|:|$|\s))/m.exec(t.replace(MONEY, ' '));
    const ref = /(?:เลขที่รายการ|รหัสอ้างอิง|เลขที่อ้างอิง|หมายเลขอ้างอิง|เลขที่ทำรายการ|Ref(?:erence)?\.?(?:No\.?|ID)?|TransactionID)[:.\s]*([A-Za-z0-9]{10,40})/i.exec(flat.replace(/([A-Za-z0-9])(?=จำนวน|ค่าธรรม)/g, '$1 '));
    const nm = names(orig);
    // ป้าย "รหัสอ้างอิง" อาจอ่านเพี้ยน จึงหารหัสที่มีทั้งตัวอักษรและตัวเลขแทน
    const code = ref ? ref[1] : (t.match(/[A-Za-z0-9]{12,40}/g) || []).find(x => /[A-Za-z]/.test(x) && (x.match(/\d/g) || []).length > 3 && !/x{3}/i.test(x)) || '';
    const slip = done || !!(!ask && code && date && tm && nm.from && nm.to);
    return { slip, ask: ask && !done, amount, fee, date, time: tm ? p2(tm[1]) + ':' + tm[2] : '', ref: code, from: nm.from, to: nm.to, banks: banksIn(lines), labeled, sure: !!(slip && labeled && amount && date && tm && nm.to), text: t };
  }
  // QR ท้ายสลิปธนาคารไทย: TLV แท็ก 00 > แท็กย่อย 02 คือเลขรายการ
  const tlv = x => { const o = {}; let i = 0; while (i + 4 <= x.length) { const l = +x.slice(i + 2, i + 4); if (!(l > 0)) break; o[x.slice(i, i + 2)] = x.slice(i + 4, i + 4 + l); i += 4 + l; } return o; };
  const qrPart = (s, tag) => { const a = tlv(String(s || ''))['00']; return (a && tlv(a)[tag]) || ''; };
  function qrRef(s) { const r = qrPart(s, '02'); return /^[A-Za-z0-9]{8,40}$/.test(r) ? r : ''; }
  // แท็กย่อย 01 คือรหัสธนาคารต้นทาง
  function qrBank(s) { const b = qrPart(s, '01'); return qrRef(s) && /^\d{3}$/.test(b) ? b : ''; }
  const KEY = [['meow', /แมว|สัตวแพทย์|รักษาสัตว์|โรงพยาบาลสัตว์|สัตว์เลี้ยง|เพ็ทช็อป|\bpets?\b|petshop|\bvet\b/i], ['coop', /สหกรณ์/], ['union', /สหภาพ/], ['pvd', /สำรองเลี้ยงชีพ/], ['shopee', /shopee|ช้อปปี้|spaylater/i], ['subs', /netflix|spotify|youtube|disney|icloud|apple\.com|google ?one|chatgpt|openai|claude|anthropic|canva|viu|subscription/i], ['card', /บัตรเครดิต|credit ?card|\bktc\b|cardx|บัตรกรุงไทย/i], ['invest', /ลงทุน|หลักทรัพย์|กองทุน|บลจ|securities|asset management|\bdime\b/i], ['elec', /การไฟฟ้า|ค่าไฟ|ไฟฟ้านครหลวง|ไฟฟ้าส่วนภูมิภาค|electricity/i], ['net', /3bb|อินเทอร์เน็ต|ค่าเน็ต|fib(?:re|er)|broadband|internet/i], ['mobile', /\bais\b|\btrue ?move|\btrue\b|\bdtac\b|ทรูมูฟ|ดีแทค|แอดวานซ์|ค่าโทรศัพท์/i], ['cafe', /กาแฟ|คาเฟ่|คาเฟ|ชานม|cafe|coffee|amazon|starbucks|tea\b|เบเกอรี่/i], ['food', /อาหาร|ข้าว|ก๋วยเตี๋ยว|หมูกระทะ|ครัว|food|kitchen|restaurant|grabfood|lineman|ส้มตำ|ปิ้งย่าง|ชาบู/i], ['go', /น้ำมัน|ปตท|ptt|bangchak|บางจาก|shell|grab|bolt|bts|mrt|รถไฟ|ทางด่วน|easypass|taxi|แท็กซี่|จอดรถ/i], ['home', /ประปา|ค่าเช่า|หอพัก|นิติบุคคล/i], ['health', /ยา\b|ร้านยา|เภสัช|โรงพยาบาล|คลินิก|ทันต|pharmacy|hospital|clinic|fascino/i], ['fun', /steam|cinema|major|sf\s|เกม/i], ['shop', /lazada|7-?eleven|เซเว่น|ซีพี|cp all|cpall|โลตัส|lotus|big\s?c|makro|แม็คโคร|tiktok|central|mr\.?\s?diy|watsons/i]];
  const guess = s => (KEY.find(k => k[1].test(s)) || [TITLE.test(s) && !/บริษัท|บจก|บมจ|หจก|ร้าน/.test(s) ? 'give' : 'other'])[0];
  root.Slip = { parse, qrRef, qrBank, guess };
  if (typeof module !== 'undefined') module.exports = root.Slip;
})(typeof self !== 'undefined' ? self : globalThis);
