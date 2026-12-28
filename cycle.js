// รอบเดือนตามวันเงินเดือนออก: จากวันสิ้นเดือนนับถอยหลัง n วันทำการ ไม่นับวันสิ้นเดือน เสาร์อาทิตย์ และวันหยุดราชการ
(function (root) {
  const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const at = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) || 1);
  const shift = (m, n) => iso(new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).slice(0, 7);
  // เฉพาะวันหยุดที่อาจอยู่ในช่วงปลายเดือน ถ้าตรงเสาร์อาทิตย์ให้หยุดชดเชยวันจันทร์
  const FIX = ['07-28', '10-23'], ONCE = ['2026-07-29', '2026-07-30'];
  function holiday(d) {
    const s = iso(d); if (ONCE.includes(s) || FIX.includes(s.slice(5))) return true;
    if (d.getDay() !== 1) return false;
    return [1, 2].some(i => FIX.includes(iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i)).slice(5)));
  }
  function payday(m, c) {
    const o = c.ov && c.ov[m]; if (o) return o;
    const d = new Date(+m.slice(0, 4), +m.slice(5, 7), 0); let n = c.n;
    while (n > 0) { d.setDate(d.getDate() - 1); if (d.getDay() % 6 && !holiday(d)) n--; }
    return iso(d);
  }
  const prev = s => { const d = at(s); d.setDate(d.getDate() - 1); return iso(d); };
  // รอบ "ม.ค." = วันเงินออกของ ธ.ค. ถึงวันก่อนเงินออกของ ม.ค.
  function range(m, c) { return c && c.on ? [payday(shift(m, -1), c), prev(payday(m, c))] : [m + '-01', iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 0))]; }
  function period(d, c) { const m = d.slice(0, 7); return c && c.on && d >= payday(m, c) ? shift(m, 1) : m; }
  function days(a, b) { const o = [], d = at(a); while (iso(d) <= b && o.length < 62) { o.push(iso(d)); d.setDate(d.getDate() + 1); } return o; }
  root.Cycle = { payday, range, period, days, shift };
  if (typeof module !== 'undefined') module.exports = root.Cycle;
})(typeof self !== 'undefined' ? self : globalThis);
