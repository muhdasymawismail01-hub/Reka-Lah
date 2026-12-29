/* Latar lima peringkat perniagaan: rumah, gerai, kedai, bengkel, kilang.
   Setiap entri ialah kandungan <svg viewBox="0 0 900 700" preserveAspectRatio="xMidYMax slice">.
   Cahaya sentiasa datang dari kanan atas, jadi sisi kiri objek lebih gelap. Lantai bermula di y=540. */
const SCENES = (() => {
  const INK = '#25303a', PAPER = '#fffdf4', SUN = '#ffc93c', RED = '#d93a2b', STEEL = '#dfe7e6',
    WOOD = '#e0a05c', LEAF = '#2f8a4c', LIME = '#57b45c', BLUE = '#2f6fb5';

  /* ---------- Bentuk asas ---------- */
  const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx ? ` rx="${rx}"` : ''}/>`;
  const band = (y, h, fill) => rect(0, y, 900, h, fill);
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const line = (d, stroke, w = 4, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const ring = (x, y, r, stroke, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
  const oval = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const at = (x, y, s, body, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  // stops: [warna, kelegapan?]
  const fade = (id, ...stops) => `<linearGradient id="${id}" x2="0" y2="1">${stops.map(([c, o = 1], i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}</linearGradient>`;

  /* ---------- Prop yang dikongsi ---------- */
  const shadow = (x, y, rx) => oval(x, y, rx, 8, '#10302f', 'opacity=".22"');

  // Pasu dengan daun melengkung; asal di tapak pasu
  const pot = (x, y, s, clay, leaf, dark) => at(x, y, s, shadow(-8, 0, 40)
    + many(7, i => { const a = i - 2.6; return path(`M0 -44Q${(a * 8 - 9).toFixed(0)} ${-96 - (i % 2) * 16} ${(a * 21).toFixed(0)} ${(Math.abs(a) * 13 - 92).toFixed(0)}Q${(a * 15 + 9).toFixed(0)} -62 0 -44z`, i % 2 ? leaf : dark); })
    + path('M-28 -46h56l-8 46h-40z', clay) + path('M-28 -46h18l4 46h-14z', '#10302f', 'opacity=".18"') + rect(-32, -54, 64, 12, clay, 3));

  // Pokok kelapa; asal di pangkal batang
  const coconut = (x, y, s) => at(x, y, s,
    path('M-15 0Q-4 -150 26 -292L42 -288Q16 -150 17 0z', '#9a6a41') + path('M-15 0Q-4 -150 26 -292L32 -290Q4 -150 -2 0z', '#7a4f2f')
    + many(8, i => line(`M${-10 + i * 4} ${-28 - i * 32}q10 5 19 1`, '#6d4529', 3))
    + ['M34 -290Q-20 -352 -92 -306Q-40 -314 34 -290', 'M34 -290Q0 -276 -62 -222Q-58 -290 34 -290', 'M34 -290Q90 -276 112 -208Q46 -238 34 -290'].map(d => path(d, '#1f6b45')).join('')
    + ['M34 -290Q12 -372 -44 -384Q-6 -350 34 -290', 'M34 -290Q70 -372 134 -352Q82 -340 34 -290', 'M34 -290Q100 -326 148 -264Q88 -294 34 -290'].map(d => path(d, '#3b9a56')).join('')
    + circle(24, -280, 11, '#b5762f') + circle(42, -276, 11, '#d5953f'));

  // Pokok pisang; asal di tapak
  const banana = (x, y, s) => at(x, y, s,
    path('M-14 0Q-8 -90 -6 -170H10Q12 -90 18 0z', '#8fa653') + path('M-14 0Q-8 -90 -6 -170H0Q-2 -90 -2 0z', '#6f8a42')
    + path('M2 -165Q-46 -262 -112 -218Q-118 -166 -92 -126Q-62 -180 2 -165', LEAF) + path('M2 -165Q60 -250 116 -196Q116 -146 92 -112Q66 -168 2 -165', LIME)
    + path('M2 -165Q-46 -290 -8 -328Q44 -296 2 -165', '#45a355') + path('M2 -165Q26 -290 84 -296Q86 -230 2 -165', LEAF)
    + line('M2 -165Q-46 -230 -104 -180M2 -165Q56 -216 106 -160M2 -165Q-14 -240 -6 -312M2 -165Q38 -240 78 -286', '#a5d680', 3)
    + line('M6 -160q26 12 26 50', '#6f8a42', 6) + line('M24 -108q-12 10 -8 24M32 -106q-6 14 0 28M40 -108q12 10 8 24', '#f2c230', 9) + path('M26 -70q6 -14 12 0q2 18 -6 26q-8 -8 -6 -26z', '#8c3350'));

  // Rangka basikal tanpa roda, 150 unit lebar; asal di tengah tiub atas
  const frame = (x, y, s, color, r = 0) => at(x, y, s, line('M-28 0H44L6 56L-28 0M6 56L-72 52L-28 0M44 0L72 58', color, 9)
    + line('M-28 0l-5 -16M44 0l-5 -18', '#c9d3d4', 6) + circle(6, 56, 9, INK) + circle(-72, 52, 5, INK), r);

  // Kotak kadbod dengan pita; asal di penjuru kiri bawah
  const carton = (x, y, w, h, c = '#cf9a5b') => rect(x, y - h, w, h, c) + rect(x, y - h, w * .22, h, '#a8733c') + rect(x + w * .52, y - h, w * .16, h * .42, '#f3dcaa')
    + line(`M${x + w * .74} ${y - 10}h${w * .16}`, '#7a4a24', 3);

  // Tin cat dengan lelehan; asal di tapak
  const tin = (x, y, c) => rect(x, y - 32, 32, 32, STEEL, 3) + rect(x, y - 32, 9, 32, '#9fb1b3', 3) + rect(x - 2, y - 36, 36, 9, c, 3) + path(`M${x + 11} ${y - 28}h15v11q-3 7 -6 0q-3 -5 -5 1q-3 3 -4 -3z`, c);

  // Lantai berjubin dengan perspektif ke arah tengah
  const tiles = (base, alt) => {
    const rows = [540, 568, 606, 656, 720], X = (n, y) => (450 + n * 62 * (y - 420) / 120).toFixed(0);
    let d = '';
    for (let r = 0; r < 4; r++) for (let i = -8; i < 8; i++) if ((i + r) % 2 === 0) d += `M${X(i, rows[r])} ${rows[r]}H${X(i + 1, rows[r])}L${X(i + 1, rows[r + 1])} ${rows[r + 1]}H${X(i, rows[r + 1])}z`;
    return band(540, 160, base) + path(d, alt);
  };

  // Lampu gantung dengan kon cahaya lembut
  const lamp = (x, y, shade, glow) => line(`M${x} 0V${y}`, '#10302f', 4) + path(`M${x - 48} ${y + 32}h96l120 ${506 - y}H${x - 168}z`, `url(#${glow})`)
    + oval(x, y + 32, 28, 9, '#fff3b8') + path(`M${x - 50} ${y + 32}q8 -34 50 -34t50 34z`, shade);

  /* ---------- 0. Depan rumah, waktu pagi ---------- */
  const rumah = () => {
    const louvre = (x, y, w, rows) => rect(x - 12, y - 12, w + 24, rows * 22 + 24, PAPER, 3) + rect(x, y, w, rows * 22, '#6fb0ab')
      + many(rows, i => path(`M${x} ${y + i * 22 + 3}h${w}v13H${x}z`, i % 2 ? '#a9dcd6' : '#bfe7df') + rect(x, y + i * 22 + 16, w, 3, '#559793'));
    const cloud = (x, y, s) => at(x, y, s, path('M-60 0q-4 -26 24 -26q10 -28 40 -20q18 -18 38 2q30 0 28 26q18 4 14 18h-150z', PAPER, 'opacity=".9"'));
    return `<defs>${fade('s0-sky', ['#79c9ea'], ['#c9ebe6'], ['#ffe9b5'])}${fade('s0-eave', ['#3f7d63', .55], ['#3f7d63', 0])}</defs>`
      + band(0, 700, 'url(#s0-sky)') + circle(806, 128, 74, '#fff3c4') + circle(806, 128, 48, '#ffd75e')
      + cloud(92, 150, .8)
      + path('M0 420Q90 330 190 390T420 380T700 390Q800 320 900 380V560H0z', '#9ccfae') + path('M0 460Q70 402 150 440T760 440Q830 396 900 436V560H0z', '#6db077')
      + coconut(92, 520, 1.02) + banana(806, 530, 1)
      // Pagar kayu dan ampaian
      + path('M0 490h900v56H0z', '#5da35f')
      + many(8, i => path(`M${i * 26 - 4} 526V440l9 -11l9 11v86z`, i % 2 ? PAPER : '#f1ead6')) + rect(0, 454, 200, 8, '#ded5bd') + rect(0, 500, 200, 8, '#ded5bd')
      + many(5, i => path(`M${778 + i * 26} 526V440l9 -11l9 11v86z`, i % 2 ? PAPER : '#f1ead6')) + rect(772, 454, 130, 8, '#ded5bd') + rect(772, 500, 130, 8, '#ded5bd')
      + line('M0 268Q90 296 206 262', '#6d4529', 3)
      + path('M16 274l66 11l-2 86q-34 8 -64 -3z', '#d4553b') + path('M16 300l65 10v12l-65 -9zM16 338l65 8v9l-65 -8z', SUN)
      + path('M104 284l16 -2q12 10 24 0l18 -4l18 24l-14 12l-8 -8l2 58h-54l2 -54l-10 8l-14 -14z', PAPER) + path('M106 312l12 -6l-2 58h-10z', '#cfe0d6')
      // Rumah: dinding papan, tingkap ram, pintu
      + rect(206, 130, 520, 414, '#b4d8b4') + many(12, i => rect(206, 162 + i * 30, 520, 3, '#97c29b')) + rect(206, 130, 34, 414, '#8fbb95')
      + rect(206, 148, 520, 74, 'url(#s0-eave)')
      + rect(206, 494, 520, 50, '#d98a5b') + rect(206, 490, 520, 7, PAPER)
      + louvre(330, 222, 104, 8) + louvre(452, 222, 104, 8) + rect(312, 408, 262, 12, '#d9cfb4', 2)
      + rect(596, 214, 108, 330, PAPER) + rect(606, 252, 88, 292, '#b5532f') + rect(606, 222, 88, 24, '#ffdf87') + line('M628 222v24M650 222v24M672 222v24', PAPER, 4)
      + rect(618, 268, 28, 104, '#93401f', 3) + rect(654, 268, 28, 104, '#93401f', 3) + rect(618, 392, 28, 126, '#93401f', 3) + rect(654, 392, 28, 126, '#93401f', 3) + circle(686, 386, 5, SUN)
      // Bumbung genting dengan ukiran papan cantik
      + path('M250 0H684L778 132H154z', '#c4532f') + path('M250 0h70L250 132h-96z', '#a34123')
      + many(3, r => line(many(13 + r, i => { const w = 434 + (r + 1) * 50, x0 = 467 - w / 2, k = w / (13 + r); return `M${(x0 + i * k).toFixed(0)} ${30 + r * 36}q${(k / 2).toFixed(0)} 12 ${k.toFixed(0)} 0`; }), '#93381d', 4))
      + rect(148, 128, 636, 14, PAPER, 2) + path(`M154 142${many(26, () => 'q12 24 24 0')}z`, PAPER)
      + rect(166, 142, 20, 404, PAPER) + rect(166, 142, 7, 404, '#cfd9c6') + rect(746, 142, 20, 404, PAPER) + rect(746, 142, 7, 404, '#cfd9c6')
      // Pasu gantung
      + line('M264 166l-16 60M264 166l16 60', '#6d4529', 3) + path('M242 226q-26 14 -20 44q12 -10 18 -26q2 30 14 42q8 -20 10 -40q8 26 20 34q8 -22 2 -40q8 18 18 20q0 -28 -20 -34z', LEAF) + path('M240 218h48q-2 28 -24 28t-24 -28z', '#d4553b')
      // Anjung simen merah, laluan dan rumput
      + band(540, 160, '#76b765') + path('M150 540H782L900 660V700H0V672z', '#dba276') + path('M150 540H782l12 12H138z', '#b87950')
      + line('M330 552L220 700M467 552V700M604 552L714 700M96 596H838M22 654H892', '#c48b60', 3)
      + pot(724, 566, .95, '#d4703f', LIME, LEAF) + pot(796, 584, 1.12, '#2b8fa3', '#e8577a', '#3b9a56') + pot(268, 562, .8, SUN, LIME, '#1f6b45')
      // Kotak perkakas lama
      + shadow(130, 602, 74) + line('M104 540q0 -28 32 -28t32 28', '#6f7f82', 7) + line('M88 552l-16 -44M176 550l20 -38', STEEL, 7) + line('M196 512l5 -9', SUN, 13)
      + rect(72, 544, 128, 54, RED, 4) + rect(72, 544, 30, 54, '#a92a20', 4) + rect(68, 538, 136, 14, '#ef5b45', 4) + rect(126, 546, 20, 14, SUN, 3) + path('M156 598v-12l12 -8l10 6v14z', '#a65f3a');
  };

  /* ---------- 1. Gerai tepi jalan, lewat petang ---------- */
  const gerai = () => {
    // Rumah kedai lama dengan tingkap melengkung dan kaki lima
    const shophouse = (x, w, top, wall, side, shutter) => rect(x, top, w, 480 - top, wall) + rect(x, top, w * .1, 480 - top, side)
      + path(`M${x} ${top}v-18h${w * .2}q${w * .06} -34 ${w * .3} -34t${w * .3} 34h${w * .2}v18z`, wall) + rect(x - 3, top, w + 6, 8, side) + circle(x + w / 2, top - 22, 8, side)
      + many(3, i => { const a = x + w * (.14 + i * .27), b = w * .19; return path(`M${a} ${top + 104}V${top + 48}a${b / 2} ${b / 2} 0 0 1 ${b} 0v56z`, shutter) + line(`M${a + b / 2} ${top + 36}v66`, wall, 3) + rect(a - 3, top + 102, b + 6, 5, side); })
      + rect(x, top + 128, w, 14, side) + path(`M${x + w * .1} 480V${top + 184}q0 -26 26 -26h${w * .8 - 52}q26 0 26 26V480z`, '#7d4650') + rect(x + w * .24, top + 190, w * .34, 290 - top, '#ffd27a');
    const valance = many(16, i => path(`M${130 + i * 40} 176h40v22q-20 26 -40 0z`, i % 2 ? '#fff4d9' : '#127a78'));
    const roof = many(16, i => path(`M${226 + i * 28} 34h28L${170 + i * 40} 178h-40z`, i % 2 ? '#fffaf0' : '#1d9490'));
    return `<defs>${fade('s1-sky', ['#6f6bb0'], ['#f08d6d'], ['#ffd07a'], ['#ffe6a8'])}${fade('s1-haze', ['#ffd9a0', 0], ['#ffd9a0', .6])}${fade('s1-road', ['#6b5a6d'], ['#544a60'])}</defs>`
      + band(0, 700, 'url(#s1-sky)') + circle(556, 268, 88, '#ffe49a') + circle(556, 268, 58, '#fff6d0')
      + path('M0 122q60 -20 120 -4t140 -8q-60 26 -130 26T0 122zM690 96q80 -20 210 -2q-60 24 -120 20t-90 -18z', '#ffc3a0', 'opacity=".8"')
      // Bukit dan pokok hujan di kejauhan
      + path('M180 420Q300 300 430 350T690 340T900 380V480H180z', '#d98a72') + path('M352 480q8 -60 -4 -96q-60 6 -62 -36q4 -44 58 -40q22 -44 78 -26q62 -14 80 30q50 2 48 42q-8 34 -66 30q-40 14 -96 2q-12 40 -4 94z', '#a8664f') + path('M382 306q30 -34 76 -16q40 -6 52 26q-70 -26 -128 -10z', '#d39a68')
      + shophouse(-34, 152, 246, '#e8a66a', '#bd7048', '#2c7d7d') + shophouse(118, 160, 224, '#e7c9a2', '#b98264', '#a94b3c') + shophouse(610, 140, 250, '#d99aa0', '#a8636f', '#3e6f8c') + shophouse(750, 160, 226, '#f0bc6c', '#c27e45', '#2f7a5a')
      + band(250, 240, 'url(#s1-haze)')
      // Tiang elektrik
      + rect(590, 190, 9, 290, '#5b3f47') + rect(562, 222, 66, 7, '#5b3f47') + line('M-10 214Q300 270 566 220Q760 256 910 204M-10 236Q300 290 624 222Q780 270 910 226', '#5b3f47', 2.5)
      // Jalan raya, kereta kecil dan bahu jalan hitam putih
      + band(478, 70, 'url(#s1-road)') + band(474, 6, '#e8b98a') + many(8, i => rect(20 + i * 124, 505, 66, 6, '#ffe6b0'))
      + at(158, 512, 1, oval(0, 4, 92, 7, '#2c2438', 'opacity=".4"') + path('M-86 0q-8 -38 16 -42l24 -4l26 -34q4 -6 12 -6h42q10 0 16 8l22 34q22 4 22 44z', '#3f9ab3') + path('M-86 0q-8 -38 16 -42l12 -2q-10 20 -6 44z', '#2a7189')
        + path('M-34 -46l18 -26q4 -4 10 -4h6v30zM8 -76h22q6 0 10 6l16 24H8z', '#ffe9bd') + rect(84, -34, 10, 12, '#fff6d0', 3) + line('M-12 -34h12', '#fff4d9', 4) + many(2, i => circle(-46 + i * 98, 0, 19, '#2c2438') + circle(-46 + i * 98, 0, 8, '#d9cbbf')))
      + many(23, i => rect(i * 40, 538, 40, 14, i % 2 ? '#fff4d9' : '#3a3044')) + band(552, 148, '#d79a72') + path('M0 552h900v8H0z', '#a96a55')
      + line('M120 560L-10 640M290 560L200 700M450 560V700M610 560L700 700M780 560L910 640M0 604H900', '#bf8160', 3) + path('M150 566H690L790 700H40z', '#8c4f55', 'opacity=".2"')
      // Kanopi berjalur
      + rect(146, 170, 12, 412, '#8e9fa3') + rect(146, 170, 5, 412, '#65777c') + rect(742, 170, 12, 412, STEEL) + rect(742, 170, 5, 412, '#8e9fa3') + rect(132, 576, 40, 12, '#4c4152', 4) + rect(728, 576, 40, 12, '#4c4152', 4)
      + roof + path('M226 34L130 178h100L300 34z', '#0b4a4c', 'opacity=".2"') + valance
      // Tiub bergantung pada tiang
      + line('M150 214h-44', '#65777c', 6) + ring(116, 250, 30, '#2c2438', 9) + ring(132, 262, 30, '#43384f', 9)
      // Meja lipat dan perkakas
      + shadow(136, 616, 104) + line('M64 520l50 92M114 520l-50 92M176 520l44 92M220 520l-44 92', '#65777c', 6) + rect(44, 506, 194, 16, SUN, 3) + rect(44, 516, 194, 6, '#c98d2a', 3)
      + rect(56, 466, 60, 40, BLUE, 4) + rect(56, 466, 16, 40, '#1f4f86', 4) + line('M72 466q0 -14 14 -14t14 14', STEEL, 5) + rect(130, 474, 24, 32, '#fff4d9', 3) + rect(133, 464, 18, 12, RED, 3) + line('M170 500l44 -14M178 486l30 16', STEEL, 7)
      // Payung besar, peti ais dan bangku plastik
      + at(-24, 0, 1, rect(811, 330, 9, 270, '#fff4d9') + path('M690 352Q720 262 815 252Q910 262 940 352Q908 336 878 352Q846 336 815 352Q784 336 752 352Q720 336 690 352z', RED) + path('M752 352Q762 280 815 252Q868 280 878 352Q846 336 815 352Q784 336 752 352z', SUN) + path('M690 352Q720 262 815 252Q762 280 752 352Q720 336 690 352z', '#a92a20') + circle(815, 250, 7, '#fff4d9')
      + shadow(806, 606, 76) + rect(752, 532, 112, 72, '#2b8fa3', 6) + rect(752, 532, 28, 72, '#1c6a7c', 6) + rect(746, 518, 124, 20, '#fffaf0', 6) + rect(796, 556, 40, 14, '#fffaf0', 4)
      + at(826, 518, 1, path('M-10 0l-4 -34h26l-4 34z', '#f08d3c') + line('M4 -34l8 -18', '#fffaf0', 4)) + at(782, 518, 1, path('M-10 0l-4 -34h26l-4 34z', '#e8577a') + line('M2 -34l-6 -18', '#fffaf0', 4)));
  };

  /* ---------- 2. Kedai ---------- */
  const kedai = () => {
    const bottles = [RED, SUN, BLUE, PAPER, '#e8743b'];
    return `<defs>${fade('s2-wall', ['#16736f'], ['#2ba39a'])}${fade('s2-glow', ['#fff3b8', .5], ['#fff3b8', 0])}${fade('s2-sky', ['#8fd6ef'], ['#fbe7b0'])}</defs>`
      + band(0, 700, 'url(#s2-wall)') + band(0, 20, '#0b4a4c') + band(440, 100, '#0f5f5e') + many(15, i => rect(i * 62 + 14, 452, 3, 80, '#0b4a4c')) + band(436, 8, SUN)
      // Tingkap ke pekan
      + rect(640, 170, 230, 210, PAPER) + rect(652, 182, 206, 186, 'url(#s2-sky)') + path('M652 368V300h40v-34h50v40h36v-26h80v88z', '#e8a15f') + path('M652 368V300h12v68zM692 368V266h12v102zM778 368V280h12v88z', '#c47a42')
      + at(690, 368, .42, line('M0 0Q4 -120 34 -200', '#7a4f2f', 18) + path('M34 -200Q-20 -262 -92 -216Q-30 -224 34 -200Q0 -186 -56 -132Q-50 -200 34 -200Q90 -186 112 -118Q46 -148 34 -200Q100 -236 148 -174Q88 -204 34 -200Q70 -282 134 -262Q82 -250 34 -200', '#1f7a4d'))
      + line('M755 182v186M652 275h206', PAPER, 8) + rect(630, 378, 250, 12, '#dcd6c2', 2)
      // Papan perkakas
      + rect(36, 214, 236, 150, '#0b4a4c', 4) + rect(40, 206, 236, 150, '#c98d4a', 4) + path(many(6, y => many(11, x => `M${56 + x * 20} ${226 + y * 22}h.1`)), 'none', 'stroke="#7a4a24" stroke-width="4" stroke-linecap="round"')
      + line('M74 236v70', RED, 9) + line('M66 224v12h16v-12M108 226v80', STEEL, 9) + line('M136 226v34', STEEL, 5) + line('M136 264v36', SUN, 13) + line('M169 226l12 40l-14 40M194 226l-12 40l14 40', INK, 9) + `<circle cx="236" cy="262" r="24" fill="none" stroke="#707f82" stroke-width="9" stroke-dasharray="7 5"/>`
      // Tayar bergantung pada rel; warna diredupkan supaya basikal menonjol
      + rect(40, 128, 820, 8, '#0b4a4c', 4) + [90, 158, 226].map(x => ring(x, 170, 26, '#1b2326', 9)).join('') + ring(318, 182, 36, '#0f4f50', 10) + ring(582, 182, 36, '#0f4f50', 10) + line('M90 134v8M158 134v8M226 134v8M318 134v8M582 134v8', PAPER, 5)
      + lamp(450, 126, SUN, 's2-glow')
      + tiles('#f0d9b0', '#c9603c') + band(540, 9, '#0b4a4c')
      // Kabinet pameran: topi keledar dan botol
      + shadow(150, 594, 130) + rect(58, 432, 200, 158, '#8f4a2a', 4) + rect(68, 446, 180, 60, '#5e2d18') + rect(68, 518, 180, 60, '#5e2d18') + rect(50, 422, 216, 14, WOOD, 3)
      + many(5, i => rect(78 + i * 34, 474, 18, 32, bottles[i], 4) + rect(82 + i * 34, 466, 10, 9, INK, 2))
      + many(2, i => { const x = 84 + i * 82; return path(`M${x} 574q0 -40 34 -40t34 34v6z`, i ? BLUE : SUN) + line(`M${x + 16} 560q4 -14 16 -18M${x + 34} 562q0 -12 8 -16`, INK, 5); })
      + many(3, i => carton(78 + i * 58, 422, 48, i % 2 ? 26 : 36, i % 2 ? '#e8b878' : '#cf9a5b'))
      // Pam lantai, tayar bersandar dan pasu
      + shadow(716, 592, 70) + ring(716, 546, 40, '#1b2326', 11) + ring(716, 546, 30, STEEL, 4) + rect(774, 492, 14, 92, RED, 3) + line('M781 492v-30M762 462h38M764 588h34', INK, 8) + line('M788 578q26 -14 14 -52t8 -40', INK, 4) + pot(838, 594, 1, SUN, LIME, '#1f7a4d');
  };

  /* ---------- 3. Bengkel jenama sendiri ---------- */
  const bengkel = () => {
    const bricks = many(13, r => many(8, i => (i * 3 + r * 5) % 7 < 3 ? `M${(i * 120 + (r % 2) * 60 - 20)} ${176 + r * 28}h48v14h-48z` : ''));
    const paints = [RED, SUN, '#2f8fb5', '#3b9a56', '#e8743b', '#8c4fa0', PAPER, '#e8577a'];
    return `<defs>${fade('s3-wall', ['#d07f55'], ['#e8a878'])}${fade('s3-shut', ['#4f7189'], ['#7898a8'])}${fade('s3-out', ['#bfe6ee'], ['#fff0c0'])}${fade('s3-glow', ['#fff3b8', .5], ['#fff3b8', 0])}${fade('s3-floor', ['#c3bfb2'], ['#9c9a92'])}</defs>`
      + band(0, 700, 'url(#s3-wall)') + path(bricks, '#bf6c45', 'opacity=".45"')
      // Bumbung keluli dan jaluran cahaya
      + band(0, 118, '#2c3f55') + many(9, i => path(`M${i * 110 - 30} 0h40l-14 118h-40z`, i === 6 || i === 7 ? '#cfeef2' : '#38506a')) + band(112, 12, '#1d2c3d')
      // Pintu gulung separuh terbuka, nampak lorong luar
      + rect(238, 150, 424, 394, '#2c3f55') + rect(256, 176, 388, 368, 'url(#s3-out)')
      + path('M256 470q50 -50 96 -24q40 -44 92 -10q50 -40 96 0q60 -30 104 16V544H256z', '#8fc58c') + rect(256, 500, 388, 44, '#d9c9a6') + path('M256 474h388v30H256z', '#f6ead0') + many(13, i => rect(262 + i * 30, 474, 5, 30, '#d8c7a0'))
      + rect(256, 176, 388, 232, 'url(#s3-shut)') + many(11, i => rect(256, 194 + i * 20, 388, 4, '#456276')) + path('M256 176h34v232h-34z', '#1d2c3d', 'opacity=".18"') + rect(256, 404, 388, 14, '#2c3f55') + rect(424, 406, 52, 9, '#8fa9b8', 3) + rect(232, 142, 436, 38, SUN, 6) + rect(232, 170, 436, 10, '#cf9420', 5)
      + rect(0, 452, 238, 92, '#2c4a63') + rect(662, 452, 238, 92, '#2c4a63') + rect(0, 446, 238, 8, PAPER) + rect(662, 446, 238, 8, PAPER)
      + lamp(206, 86, PAPER, 's3-glow') + lamp(700, 86, PAPER, 's3-glow')
      // Rel rangka yang baru dicat
      + rect(0, 146, 238, 9, INK) + rect(662, 146, 238, 9, INK)
      + [[84, RED], [176, SUN], [734, PAPER], [826, '#1d9490']].map(([x, c]) => line(`M${x} 152v28q0 8 7 8`, STEEL, 4) + frame(x + 6, 206, .82, c, 74)).join('')
      // Lantai konkrit dengan garisan keselamatan
      + band(540, 160, 'url(#s3-floor)') + band(540, 8, '#77756f') + path('M256 548h388l60 60H196z', '#fff0c0', 'opacity=".45"') + path('M176 556h12L64 700H46zM712 556h12L854 700h-18z', SUN)
      // Rak cat
      + shadow(136, 598, 104) + rect(54, 334, 176, 262, INK) + rect(64, 344, 156, 252, '#3b5570')
      + many(3, r => many(4, i => tin(70 + i * 38, 412 + r * 82, paints[(i * 3 + r * 5) % 8])) + rect(50, 412 + r * 82, 184, 10, WOOD, 2))
      + path('M54 334h12v262H54zM218 334h12v262h-12z', '#1a242d')
      + at(96, 334, 1, path('M0 0v-34h30V0z', STEEL) + path('M4 -34l6 -14h48v14H34v24H22v-24z', '#6f7f82') + rect(56, -46, 12, 8, RED))
      // Meja kerja: ragum, roda dalam pelaras, laci
      + shadow(756, 600, 120) + rect(658, 484, 202, 18, WOOD, 3) + rect(658, 496, 202, 7, '#a8693a', 3) + rect(670, 503, 16, 94, '#8f4a2a') + rect(834, 503, 16, 94, '#b0643b') + rect(686, 566, 148, 10, '#8f4a2a') + rect(752, 503, 82, 50, RED, 3) + line('M780 519h26M780 540h26', PAPER, 5)
      + carton(694, 566, 50, 38)
      + ring(800, 416, 46, '#1b2326', 9) + ring(800, 416, 38, STEEL, 3) + line('M762 416h76M800 378v76M773 389l54 54M827 389l-54 54', STEEL, 2) + line('M800 416V482M778 482h44', RED, 8) + circle(800, 416, 7, INK)
      + path('M676 484v-16h12v-20h-10v-14h42v14h-10v20h12v16z', '#2f8fb5') + line('M720 441h22M742 430v22', STEEL, 5);
  };

  /* ---------- 4. Kilang ---------- */
  const kilang = () => {
    const tower = (x, w, h, c, lit) => rect(x, 412 - h, w, h, c) + path(many(Math.floor(h / 16) - 1, r => `M${x + 6} ${424 - h + r * 16}h${w - 12}`), 'none', `stroke="${lit}" stroke-width="4" stroke-dasharray="6 5"`);
    const spire = (x, h, c, side) => path(`M${x - 20} 412V${412 - h * .62}h5V${412 - h * .8}h6V${412 - h * .92}h6L${x} ${412 - h * 1.12}L${x + 3} ${412 - h * .92}h6V${412 - h * .8}h6V${412 - h * .62}h5V412z`, c) + rect(x - 20, 412 - h * .62, 12, h * .62, side) + line(`M${x - 7} ${412 - h * .7}h16M${x - 7} ${412 - h * .5}h22M${x - 7} ${412 - h * .32}h22`, side, 3);
    const joint = (x, y, r) => circle(x, y, r, INK) + circle(x, y, r * .45, STEEL);
    const limb = (a, b, w) => line(`M${a}L${b}`, '#c04f1d', w) + line(`M${a}L${b}`, '#f47a2f', w * .62);
    const truss = `M0 24H900M0 104H900${many(10, i => `M${i * 100 - 50} 104L${i * 100} 24L${i * 100 + 50} 104`)}`;
    return `<defs>${fade('s4-sky', ['#6fbfe6'], ['#c5e8ee'], ['#ffeec2'])}${fade('s4-roof', ['#24405f'], ['#4b7592'])}${fade('s4-floor', ['#a9c3cc'], ['#6f909f'])}${fade('s4-beam', ['#ffffff', .4], ['#ffffff', 0])}</defs>`
      + band(0, 700, '#dbe6e6') + band(0, 130, 'url(#s4-roof)') + many(4, i => path(`M${60 + i * 220} 0h90l-14 60h-62z`, '#d8f1f4'))
      // Bandar raya di luar tingkap
      + rect(30, 176, 840, 236, 'url(#s4-sky)') + path('M60 246q8 -20 34 -14q14 -20 38 -4q26 -4 28 18zM600 226q8 -16 28 -12q14 -16 34 -2q24 -2 26 14z', PAPER, 'opacity=".85"')
      + path('M30 372q120 -60 240 -26t260 -10t340 20v56H30z', '#a5cfc9')
      + [[44, 44, 96], [92, 34, 142], [196, 46, 92], [246, 32, 124], [398, 40, 84], [500, 34, 116], [540, 48, 78], [640, 38, 132], [776, 36, 112], [816, 50, 150]].map(([x, w, h]) => tower(x, w, h, '#8fbfd0', '#b8dce2')).join('')
      + spire(332, 178, '#a9d0da', '#7fb0c4') + path('M366 412V292l44 -34V412z', '#a9d0da') + path('M366 412V292l14 -11V412z', '#7fb0c4')
      + path('M607 412l4 -140h6l4 140z', '#7fb0c4') + path('M600 272q2 -18 14 -20t14 20l-6 12h-16z', '#a9d0da') + rect(612, 214, 4, 40, '#7fb0c4')
      + path('M30 412v-22q40 -22 80 -6q50 -24 100 0q60 -20 110 2q70 -24 130 0q60 -18 120 0q70 -26 130 0q60 -20 170 0v26z', '#62a883')
      // Bingkai tingkap dan tiang
      + path('M27 170h850v8H27zM30 282h840v5H30z', '#f7fbfa') + many(13, i => rect(27 + i * 70, 172, i % 3 ? 5 : 14, 242, '#f7fbfa')) + band(410, 14, '#f7fbfa') + band(420, 6, '#9db7bd')
      + band(426, 118, '#2f5d7c') + many(15, i => rect(i * 62 + 10, 434, 4, 106, '#284f6b')) + band(470, 10, SUN)
      + line(truss, '#16293f', 9) + line(truss, '#6c96ad', 3)
      // Kren gantri
      + band(128, 26, SUN) + band(146, 8, '#cf9420') + many(23, i => path(`M${i * 40} 132h12l-8 12h-12z`, INK)) + rect(706, 120, 88, 46, RED, 5) + rect(706, 120, 22, 46, '#a92a20', 5) + circle(728, 168, 9, INK) + circle(772, 168, 9, INK)
      + line('M742 166v60M758 166v60', INK, 4) + rect(734, 222, 32, 22, INK, 4) + line('M750 244v12q14 4 10 16t-20 4', INK, 7) + line('M750 276L700 314M750 276L804 314', INK, 3) + carton(694, 358, 116, 46)
      // Lantai licin dengan pantulan tingkap
      + band(540, 160, 'url(#s4-floor)') + band(540, 7, '#1f4059') + many(4, i => path(`M${150 + i * 160} 547h100l${-40 + i * 26} 153h-130z`, 'url(#s4-beam)')) + path('M190 552h12L70 700H50zM698 552h12L850 700h-20z', SUN)
      // Lengan robot memegang rangka
      + shadow(118, 602, 92) + path('M66 600v-20q0 -10 12 -10h84q12 0 12 10v20z', INK) + path('M84 570l10 -44h52l10 44z', '#f47a2f') + path('M84 570l10 -44h16l-8 44z', '#c04f1d')
      + frame(226, 336, .82, RED, 6) + limb('120 512', '92 372', 40) + limb('92 372', '186 290', 30) + joint(120, 516, 24) + joint(92, 372, 21) + line('M186 290l24 18M210 308v20M210 308l20 4v18', INK, 9) + joint(186, 290, 14)
      // Kotak siap dihantar di atas palet
      + shadow(768, 606, 118) + rect(668, 588, 196, 8, '#a8693a') + many(4, i => rect(668 + i * 60, 594, 16, 12, '#7a4a24')) + rect(668, 604, 196, 5, '#a8693a')
      + carton(674, 588, 92, 62) + carton(770, 588, 90, 62, '#dba868') + carton(690, 526, 80, 54, '#e3b577') + carton(774, 526, 84, 54) + carton(770, 472, 78, 48, '#dba868');
  };

  return [rumah(), gerai(), kedai(), bengkel(), kilang()];
})();
