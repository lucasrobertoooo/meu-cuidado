'use strict';

/* ============================================================
 * Meu Jardim · v0.1 · port adaptado do companheiro.html (Hammerspoon)
 * Curva XP escalonada 2x · sem prestige (vai e volta · v1 sem renascimento)
 * Helpers SVG do plant: idênticos ao original, parâmetro `p` fixo em 'normal'
 * ============================================================ */

const $ = (id) => document.getElementById(id);

/* ---------- LEVELS · curva acelerada v1.3 (progressão mais visível) ---------- */
// 11 níveis (Lucas V6 · reorganização das fases do jardim).
// v1.5 · O personagem central virou um BLOB/mochi fofo (espírito do jardim).
// Os thresholds de XP são IDÊNTICos aos da era-planta (não mexer na curva);
// só os nomes de exibição/emoji/subtexto mudaram. Nomes finais o Lucas aprova.
// 1 nível = 1 FORMA. Encher a barra sempre EVOLUI (muda a aparência). Curva crescente.
const LEVELS = [
  ['Ovo',                  0],   // ovo · choca ao encher pra 200
  ['Filhote',            200],   // nasce (forma 1)
  ['Jovem',              600],   // ~vários dias
  ['Companheiro',       1400],
  ['Guardião',          3000],
  ['Ancião',            6000],
  ['Ancião radiante',  12000],   // forma 5 + glow ouro
  ['Espírito noturno', 22000]    // forma 5 + glow élfico
];
// Stage 10 (Espírito do jardim): cada 2500 XP excedentes = +1 "brilho" (até 12) — grau de aura.
const TREES_PER_XP = 2500;
const MAX_TREES = 12;
const LEVEL_EMOJI = ['🥚','🐣','🦇','🦇','🦇','🦇','🌟','🌀'];
const STAGE_TEXT = [
  'O que será que vai nascer?',
  'Acabou de nascer',
  'Crescendo com você',
  'Seu companheiro fiel',
  'Forte e presente',
  'Sábio e sereno',
  'Radiante de tanto cuidado',
  'Espírito pleno ✨'
];

function levelInfo(xp) {
  let i = 0;
  for (let j = 0; j < LEVELS.length; j++) if (xp >= LEVELS[j][1]) i = j;
  const c = LEVELS[i], n = LEVELS[i + 1];
  return { name: c[0], min: c[1], next: n ? n[1] : c[1], last: !n, idx: i };
}


// === v1.5 · Arte do PERSONAGEM (morcego · 5 formas + pose de descanso) ===
// Lucas entregou 5 formas de evolução (build/creature/): char-1 (bolinha) →
// char-2 (orelhas) → char-3 (barriga+presas) → char-4 (asas abertas) → char-5 (majestoso).
// char-rest = char-4 com asas fechadas (usado no humor "escondida" e no sono das formas 4/5).
// Níveis acima da 5ª forma reusam char-5 + GLOW colorido em código (ver CR_TIERS/_creatureTier).
// Se um asset faltar, cai no placeholder SVG (_blobPlaceholder).
// Pose de descanso (sono): char-1-rest/2/3 = formas 1/2/3 (arte própria); char-rest = formas 4/5.
// A arte de descanso é desenhada EM PÉ (asas recolhidas) e o código inverte 180° via CSS.
const CREATURE_ASSETS = new Set(['char-egg', 'char-1', 'char-2', 'char-3', 'char-4', 'char-5', 'char-rest', 'char-1-rest', 'char-2-rest', 'char-3-rest']);
// Quando o Lucas reexportar as formas SEM olhos/presas, virar isto pra true → o rosto (olhos/boca/
// presas) é desenhado em SVG por humor, permitindo expressões custom (sede, triste, feliz…).
const CREATURE_FACELESS = true;
function _hasCreature(name) { return CREATURE_ASSETS.has(name); }
function _creatureImg(name, x, y, w, h) {
  // Path relativo a src/index.html (onde o renderer mora).
  return `<image href="../build/creature/${name}.png" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
}

// === v1.5 · Ícones inline (outline, estilo Tabler) — substituem emojis ===
// Herdam cor (currentColor) e tamanho (font-size via width/height em em). Uso: ICN('droplet').
const ICN_PATHS = {
  droplet:   '<path d="M12 3.5c-1.6 3-6 6.4-6 10.2a6 6 0 0 0 12 0c0-3.8-4.4-7.2-6-10.2z"/>',
  coffee:    '<path d="M5 9h11v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 9h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 4.5c-.3.6-.3 1.2 0 1.8M11.5 4.5c-.3.6-.3 1.2 0 1.8"/><path d="M4 20.5h13"/>',
  book:      '<path d="M3 5.5a8 8 0 0 1 9 .8a8 8 0 0 1 9-.8v12a8 8 0 0 0-9 .8a8 8 0 0 0-9-.8z"/><path d="M12 6.3v12"/>',
  activity:  '<path d="M3 12h4l3 8l4-16l3 8h4"/>',
  eye:       '<circle cx="12" cy="12" r="2.2"/><path d="M21 12c-2.4 4-5.4 6-9 6s-6.6-2-9-6c2.4-4 5.4-6 9-6s6.6 2 9 6z"/>',
  check:     '<path d="M5 12.5l4.5 4.5l9.5-10"/>',
  x:         '<path d="M6 6l12 12M18 6l-12 12"/>',
  clock:     '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pin:       '<path d="M9 4h6M10 4l-.5 6l-2 3v2h9v-2l-2-3l-.5-6M12 17v4"/>',
  sliders:   '<path d="M5 6h9M18 6h1M5 12h1M10 12h9M5 18h6M15 18h4"/><circle cx="16" cy="6" r="1.6"/><circle cx="8" cy="12" r="1.6"/><circle cx="13" cy="18" r="1.6"/>',
  star:      '<path d="M12 4.5l2.2 4.5l5 .7l-3.6 3.5l.85 4.95L12 15.9l-4.45 2.35l.85-4.95L4.8 9.7l5-.7z"/>',
  capsule:   '<path d="M5 12.5l7.5-7.5a4.6 4.6 0 0 1 6.5 6.5L11.5 19a4.6 4.6 0 0 1-6.5-6.5z"/><path d="M8.7 8.7l6.6 6.6"/>',
  leaf:      '<path d="M5 20c.5-4.5 2.5-8.5 7-10.5M9.5 17c1-1 3-3 3-6.5c0-3 2-5 5.5-5c1 4.5-1 9.5-4.5 11.5c-2.2 1.3-5.5 1.5-8-.5z"/>',
  sparkles:  '<path d="M12 4l1.4 4.1l4.1 1.4l-4.1 1.4L12 15l-1.4-4.1L6.5 9.5l4.1-1.4z"/><path d="M18 15l.6 1.7l1.7.6l-1.7.6l-.6 1.7l-.6-1.7l-1.7-.6l1.7-.6z"/>',
  chevron:   '<path d="M9 6l6 6l-6 6"/>',
  bell:      '<path d="M10 5a2 2 0 0 1 4 0a7 7 0 0 1 4 6v3l1.5 2.5h-15L6 14v-3a7 7 0 0 1 4-6z"/><path d="M9.5 18.5a2.5 2.5 0 0 0 5 0"/>',
  play:      '<path d="M7 5l12 7l-12 7z"/>',
  moon:      '<path d="M18 15a7 7 0 0 1-9-9a7.5 7.5 0 1 0 9 9z"/>',
  minimize:  '<path d="M9 4v3a2 2 0 0 1-2 2H4M20 9h-3a2 2 0 0 1-2-2V4M15 20v-3a2 2 0 0 1 2-2h3M4 15h3a2 2 0 0 1 2 2v3"/>',
  zzz:       '<path d="M4 20h6l-6-7h6M14 12h5l-5-6h5"/>',
  note:      '<path d="M5 4h14a1 1 0 0 1 1 1v10l-5 5H6a1 1 0 0 1-1-1z"/><path d="M15 20v-4a1 1 0 0 1 1-1h4"/><path d="M8.5 9h7M8.5 13h4"/>',
  heart:     '<path d="M12 20l-7.5-7.4a4.2 4.2 0 0 1 6-5.9l1.5 1.5l1.5-1.5a4.2 4.2 0 0 1 6 5.9z"/>',
  calendar:  '<path d="M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 9.5h16M8 3v4M16 3v4"/>',
};
function ICN(name, opts) {
  const p = ICN_PATHS[name];
  if (!p) return '';
  const cls = 'icn' + (opts && opts.cls ? ' ' + opts.cls : '');
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}


/* ============================================================
 * v1.5 · BLOB / mochi (personagem central novo · substitui a planta)
 * Coord space 96×108 (mesmo wrapper scale(4)). Chão em y≈102.
 * Placeholder SVG expressivo agora; troca automática por PNG quando
 * o Lucas adicionar 'blob-s{st}' (e opcional 'face-{mood}') em CREATURE_ASSETS.
 * O MOVIMENTO (respira/pula/murcha/squash) vem de CSS via classes .mood-* no #plant.
 * ============================================================ */
// v1.5 · Paleta "Rosa Carvão": placeholder vermelho/rosa/preto (casa com o morcego futuro).
const BLOB_COLORS = {
  radiante:  { body:'#db2b3f', belly:'#f6b8c2', edge:'#8f0f22', blush:'#ef6f92' },
  tranquila: { body:'#d1354a', belly:'#f2b2bf', edge:'#8a1120', blush:'#e87f96' },
  sede:      { body:'#cf6a56', belly:'#f2c8ba', edge:'#9c3322', blush:'#e6a07a' },
  murcha:    { body:'#9c777c', belly:'#c6abae', edge:'#6e4f54', blush:'transparent' },
  escondida: { body:'#8a6d72', belly:'#ab969a', edge:'#5e4a4e', blush:'transparent' },
};

function _creatureDefs() {
  return `<defs>
    <radialGradient id="crGlowGold" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe6a8" stop-opacity=".85"/>
      <stop offset=".5" stop-color="#ffcf6a" stop-opacity=".4"/>
      <stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="crGlowElf" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#dccbff" stop-opacity=".9"/>
      <stop offset=".5" stop-color="#b98cff" stop-opacity=".45"/>
      <stop offset="1" stop-color="#b98cff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="crAura" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#f9d6de" stop-opacity=".6"/>
      <stop offset=".6" stop-color="#f2b8c6" stop-opacity=".24"/>
      <stop offset="1" stop-color="#f2b8c6" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

function _blobFace(cx, eyeY, rx, mood) {
  const dx = Math.min(7, rx * 0.42);
  const lx = cx - dx, rex = cx + dx;
  const eye = (x) => {
    if (mood === 'radiante') return `<path d="M${x-2.4} ${eyeY+0.6} q2.4 -3.2 4.8 0" fill="none" stroke="#1c1518" stroke-width="1.4" stroke-linecap="round"/>`;
    if (mood === 'murcha')   return `<path d="M${x-2.2} ${eyeY} h4.4" stroke="#4a3a3e" stroke-width="1.3" stroke-linecap="round"/>`;
    if (mood === 'escondida')return `<circle cx="${x}" cy="${eyeY}" r="1.1" fill="#1c1518"/>`;
    return `<circle cx="${x}" cy="${eyeY}" r="2.1" fill="#1c1518"/><circle cx="${x-0.7}" cy="${eyeY-0.7}" r="0.7" fill="#fff"/>`;
  };
  let s = eye(lx) + eye(rex);
  const my = eyeY + 4;
  if (mood === 'radiante')       s += `<path d="M${cx-3.5} ${my} q3.5 4 7 0" fill="none" stroke="#1c1518" stroke-width="1.3" stroke-linecap="round"/>`;
  else if (mood === 'tranquila') s += `<path d="M${cx-2.5} ${my} q2.5 2.2 5 0" fill="none" stroke="#1c1518" stroke-width="1.2" stroke-linecap="round"/>`;
  else if (mood === 'sede') {    s += `<ellipse cx="${cx}" cy="${my}" rx="1.6" ry="1.9" fill="#1c1518"/>`;
                                 s += `<path d="M${cx+dx+3} ${eyeY-1} q1.6 3 0 4.6 q-1.6 -1.6 0 -4.6 Z" fill="#8fc7e8" opacity=".85"/>`; }
  else if (mood === 'murcha')    s += `<path d="M${cx-3} ${my+1} q3 -3 6 0" fill="none" stroke="#4a3a3e" stroke-width="1.2" stroke-linecap="round"/>`;
  else                           s += `<path d="M${cx-2} ${my} h4" stroke="#4a3a3e" stroke-width="1" stroke-linecap="round"/>`;
  return s;
}

// Rosto por humor desenhado SOBRE a arte sem-rosto. Tudo escala com r (raio do rosto).
// fangs = presas (só a partir da 3ª forma).
function _creatureFace(cx, cy, r, mood, fangs) {
  const ink = '#1c1518', gray = '#4a3a3e';
  const sw = Math.max(0.8, r * 0.11);
  const dx = r * 0.42;      // distância entre olhos
  const F = (n) => n.toFixed(1);
  const eye = (x) => {
    if (mood === 'dormindo')  return `<path d="M${F(x-r*0.16)} ${F(cy-r*0.02)} q${F(r*0.16)} ${F(r*0.18)} ${F(r*0.32)} 0" fill="none" stroke="${ink}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
    if (mood === 'radiante')  return `<path d="M${F(x-r*0.16)} ${F(cy+r*0.05)} q${F(r*0.16)} -${F(r*0.24)} ${F(r*0.32)} 0" fill="none" stroke="${ink}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
    if (mood === 'murcha')    return `<path d="M${F(x-r*0.14)} ${F(cy)} h${F(r*0.28)}" stroke="${gray}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
    if (mood === 'escondida') return `<circle cx="${F(x)}" cy="${F(cy)}" r="${F(r*0.08)}" fill="${ink}"/>`;
    return `<circle cx="${F(x)}" cy="${F(cy)}" r="${F(r*0.15)}" fill="${ink}"/><circle cx="${F(x-r*0.05)}" cy="${F(cy-r*0.06)}" r="${F(r*0.05)}" fill="#fff"/>`;
  };
  let s = eye(cx - dx) + eye(cx + dx);
  const my = cy + r * 0.42;
  if (mood === 'radiante')       s += `<path d="M${F(cx-r*0.22)} ${F(my)} q${F(r*0.22)} ${F(r*0.28)} ${F(r*0.44)} 0" fill="none" stroke="${ink}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
  else if (mood === 'sede') {    s += `<ellipse cx="${F(cx)}" cy="${F(my)}" rx="${F(r*0.1)}" ry="${F(r*0.13)}" fill="${ink}"/>`;
                                 s += `<path d="M${F(cx+dx+r*0.16)} ${F(cy-r*0.06)} q${F(r*0.1)} ${F(r*0.2)} 0 ${F(r*0.3)} q-${F(r*0.1)} -${F(r*0.1)} 0 -${F(r*0.3)} Z" fill="#8fc7e8" opacity=".9"/>`; }
  else if (mood === 'murcha')    s += `<path d="M${F(cx-r*0.18)} ${F(my+r*0.06)} q${F(r*0.18)} -${F(r*0.2)} ${F(r*0.36)} 0" fill="none" stroke="${gray}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
  else if (mood === 'escondida') s += `<path d="M${F(cx-r*0.12)} ${F(my)} h${F(r*0.24)}" stroke="${gray}" stroke-width="${F(sw*0.9)}" stroke-linecap="round"/>`;
  else if (mood === 'dormindo')  s += `<ellipse cx="${F(cx)}" cy="${F(my+r*0.02)}" rx="${F(r*0.07)}" ry="${F(r*0.09)}" fill="none" stroke="${ink}" stroke-width="${F(sw*0.8)}"/>`;
  else                           s += `<path d="M${F(cx-r*0.16)} ${F(my)} q${F(r*0.16)} ${F(r*0.16)} ${F(r*0.32)} 0" fill="none" stroke="${ink}" stroke-width="${F(sw)}" stroke-linecap="round"/>`;
  if (fangs && mood !== 'escondida') {
    const fy = my + r * 0.02, fd = r * 0.14, fw = r * 0.075, fh = r * 0.24;
    s += `<path d="M${F(cx-fd-fw)} ${F(fy)} L${F(cx-fd+fw)} ${F(fy)} L${F(cx-fd)} ${F(fy+fh)} Z" fill="#fff" stroke="${ink}" stroke-width="${F(sw*0.35)}" stroke-linejoin="round"/>`;
    s += `<path d="M${F(cx+fd-fw)} ${F(fy)} L${F(cx+fd+fw)} ${F(fy)} L${F(cx+fd)} ${F(fy+fh)} Z" fill="#fff" stroke="${ink}" stroke-width="${F(sw*0.35)}" stroke-linejoin="round"/>`;
  }
  return s;
}

function _blobPlaceholder(st, mood) {
  const C = BLOB_COLORS[mood] || BLOB_COLORS.tranquila;
  const w = 24 + st * 2.2;
  const flat = mood === 'murcha' ? 0.72 : mood === 'escondida' ? 0.6 : 0.86;
  const h = w * flat;
  const baseY = 101, cx = 48;
  const cy = baseY - h / 2, top = baseY - h;
  const rx = w / 2, ry = h / 2;
  let g = '';
  // sombra de chão suave
  g += `<ellipse cx="${cx}" cy="${baseY + 1}" rx="${(w * 0.5).toFixed(1)}" ry="${(w * 0.13).toFixed(1)}" fill="#3a2a2e" opacity=".14"/>`;
  // aura (radiante ou estágios altos)
  if (mood === 'radiante' || st >= 8) g += `<circle cx="${cx}" cy="${cy.toFixed(1)}" r="${(w * 0.85).toFixed(1)}" fill="url(#crAura)"/>`;
  // pezinhos
  const footY = baseY - 1, footR = Math.max(2.4, w * 0.12), footDX = w * 0.26;
  g += `<ellipse cx="${(cx - footDX).toFixed(1)}" cy="${footY}" rx="${footR.toFixed(1)}" ry="${(footR*0.8).toFixed(1)}" fill="${C.edge}"/>`;
  g += `<ellipse cx="${(cx + footDX).toFixed(1)}" cy="${footY}" rx="${footR.toFixed(1)}" ry="${(footR*0.8).toFixed(1)}" fill="${C.edge}"/>`;
  // corpo mochi
  g += `<path d="M${(cx-rx).toFixed(1)} ${cy.toFixed(1)} C ${(cx-rx).toFixed(1)} ${(top+ry*0.15).toFixed(1)}, ${(cx-rx*0.5).toFixed(1)} ${top.toFixed(1)}, ${cx} ${top.toFixed(1)} C ${(cx+rx*0.5).toFixed(1)} ${top.toFixed(1)}, ${(cx+rx).toFixed(1)} ${(top+ry*0.15).toFixed(1)}, ${(cx+rx).toFixed(1)} ${cy.toFixed(1)} C ${(cx+rx).toFixed(1)} ${(baseY-ry*0.05).toFixed(1)}, ${(cx+rx*0.55).toFixed(1)} ${baseY}, ${cx} ${baseY} C ${(cx-rx*0.55).toFixed(1)} ${baseY}, ${(cx-rx).toFixed(1)} ${(baseY-ry*0.05).toFixed(1)}, ${(cx-rx).toFixed(1)} ${cy.toFixed(1)} Z" fill="${C.body}" stroke="${C.edge}" stroke-width="1"/>`;
  // brilho de barriga
  g += `<ellipse cx="${(cx-rx*0.28).toFixed(1)}" cy="${(cy-ry*0.2).toFixed(1)}" rx="${(rx*0.5).toFixed(1)}" ry="${(ry*0.5).toFixed(1)}" fill="${C.belly}" opacity=".55"/>`;
  // folhinha na cabeça (>= brotinho)
  if (st >= 2) {
    g += `<path d="M${cx} ${top.toFixed(1)} q -1 -6 -5 -8 q 5 -1 6 6 Z" fill="#8f1f30" stroke="#5e1220" stroke-width=".6"/>`;
    if (st >= 5) g += `<path d="M${cx} ${top.toFixed(1)} q 1 -5 5 -6 q -3 4 -3 6 Z" fill="#b23a50"/>`;
  }
  // bochechas
  if (C.blush !== 'transparent') {
    const cheekY = (cy + ry*0.15).toFixed(1), cheekDX = rx*0.62;
    g += `<ellipse cx="${(cx-cheekDX).toFixed(1)}" cy="${cheekY}" rx="2.6" ry="1.7" fill="${C.blush}" opacity=".5"/>`;
    g += `<ellipse cx="${(cx+cheekDX).toFixed(1)}" cy="${cheekY}" rx="2.6" ry="1.7" fill="${C.blush}" opacity=".5"/>`;
  }
  // rosto
  g += _blobFace(cx, cy - ry*0.08, rx, mood);
  // brilhos (radiante)
  if (mood === 'radiante') {
    g += `<g fill="#fff2b8"><circle cx="${(cx+rx+3).toFixed(1)}" cy="${(top+2).toFixed(1)}" r="1.4"/><circle cx="${(cx-rx-2).toFixed(1)}" cy="${cy.toFixed(1)}" r="1"/><circle cx="${(cx+rx-1).toFixed(1)}" cy="${(baseY-ry).toFixed(1)}" r="0.9"/></g>`;
  }
  return g;
}

// Mapa dos 11 estágios de XP → 5 formas de arte (+ glow nos níveis do topo).
// A forma cresce a cada ~2 níveis; a 5ª forma chega no estágio 8; 9 e 10 ganham glow.
// v1.5 · formas MAIORES e crescimento gradual (ele voa, ocupa melhor o espaço).
// Glow tiers ficam no mesmo tamanho da 5ª forma (a aura é o "level up" visual) pra não cortar.
// ar=proporção do PNG (w/h) · fy=centro vertical da cabeça (fração da imagem) · fr=raio do rosto
// (fração da largura renderizada) · fangs=presas (a partir da 3ª forma, char-3).
// `rest` = pose de DESCANSO (dormindo) por forma. Arte é desenhada EM PÉ (asas recolhidas) e o
// código inverte 180° via CSS. Formas 1-3 usam arte própria (char-N-rest); 4/5 reusam char-rest.
// A arte de descanso tem as MESMAS dimensões da de voo e o rosto no mesmo lugar (só muda a asa),
// então ar/fy/fr do rest = os da forma de voo. (char-rest 4/5 é tall → geometria própria.)
const REST_45 = { asset: 'char-rest', ar: 0.65, fy: 0.44, fr: 0.25 }; // char-rest (formas 4/5): rosto no centro da cabeça, tamanho compatível
const CR_TIERS = [
  { max: 0,  asset: 'char-egg', w: 64, h: 69, ar: 0.93, noFace: true }, // ovo: SEM rosto e SEM pose de dormir; anima normal
  { max: 1,  asset: 'char-1', w: 72, h: 66, ar: 1.63, fy: 0.44, fr: 0.24, rest: { asset: 'char-1-rest', ar: 1.63, fy: 0.44, fr: 0.24 } },
  { max: 2,  asset: 'char-2', w: 77, h: 71, ar: 1.22, fy: 0.40, fr: 0.22, rest: { asset: 'char-2-rest', ar: 1.22, fy: 0.40, fr: 0.22 } },
  { max: 3,  asset: 'char-3', w: 81, h: 75, ar: 1.22, fy: 0.37, fr: 0.20, fangs: true, rest: { asset: 'char-3-rest', ar: 1.22, fy: 0.37, fr: 0.20 } },
  { max: 4,  asset: 'char-4', w: 84, h: 78, ar: 1.32, fy: 0.40, fr: 0.17, fangs: true, rest: REST_45 },
  { max: 5,  asset: 'char-5', w: 86, h: 80, ar: 1.75, fy: 0.40, fr: 0.13, fangs: true, rest: REST_45 },
  { max: 6,  asset: 'char-5', w: 86, h: 80, ar: 1.75, fy: 0.40, fr: 0.13, fangs: true, glow: 'gold', rest: REST_45 },
  { max: 99, asset: 'char-5', w: 86, h: 80, ar: 1.75, fy: 0.40, fr: 0.13, fangs: true, glow: 'elf', rest: REST_45 },
];
function _creatureTier(st) {
  for (const t of CR_TIERS) if (st <= t.max) return t;
  return CR_TIERS[CR_TIERS.length - 1];
}
// Nome que a Pri deu à FORMA atual (por asset; glow reusa char-5; ovo tem o dele). Vazio = nome padrão.
function creatureName(st) { return state?.creatureNames?.[_creatureTier(st).asset]; }

// Renderiza o personagem no estágio `st` com humor `mood`. Usa os PNGs (5 formas + glow),
// e cai no placeholder SVG só se algum asset faltar.
function _creatureSVG(st, opts) {
  opts = opts || {};
  const mood = opts.mood || 'tranquila';
  const sleep = !!opts.sleep;
  // Dormindo → rosto de olhos fechados; senão o humor normal.
  const faceMood = sleep ? 'dormindo' : mood;
  const tier = _creatureTier(st);
  // Pose de DESCANSO: dormindo (arte char-N-rest da forma, invertida via CSS) OU "escondida" nas
  // formas maiores (char-rest). Usa a arte de descanso só se o PNG existir; senão cai na forma de voo
  // (que, dormindo, o CSS inverte e o rosto fica de olhos fechados). Dimensões (w/h) seguem a forma.
  let asset = tier.asset;
  let ar = tier.ar, fyF = tier.fy, frF = tier.fr, isRest = false;
  const wantRest = sleep || (mood === 'escondida' && st >= 6);
  if (wantRest && tier.rest && _hasCreature(tier.rest.asset)) {
    asset = tier.rest.asset; ar = tier.rest.ar; fyF = tier.rest.fy; frF = tier.rest.fr; isRest = true;
  }
  let b = '';
  if (_hasCreature(asset)) {
    // Ele VOA → sem sombra de chão + centralizado verticalmente (ocupa melhor o espaço).
    const cy = 54;
    const x = (48 - tier.w / 2).toFixed(1);
    const y = (cy - tier.h / 2).toFixed(1);
    // O glow dos níveis do topo é feito por CSS (drop-shadow em volta da silhueta) via data-glow no #plant.
    b += `<image href="../build/creature/${asset}.png" x="${x}" y="${y}" width="${tier.w}" height="${tier.h}" preserveAspectRatio="xMidYMid meet"/>`;
    // Rosto por humor desenhado em código (PNGs vêm SEM olhos/presas). Posição por forma/pose.
    // O ovo (noFace) não tem rosto.
    if (CREATURE_FACELESS && !tier.noFace) {
      const renderedW = Math.min(tier.w, tier.h * ar); // meet: cabe por largura (art largo) ou altura (rest)
      const faceCy = cy + (fyF - 0.5) * (renderedW / ar);
      b += _creatureFace(48, faceCy, frF * renderedW, faceMood, !!tier.fangs && !isRest && !sleep);
    }
  } else {
    b += _blobPlaceholder(st, mood);
  }
  return `<svg viewBox="0 0 384 432" shape-rendering="geometricPrecision" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${_creatureDefs()}<g transform="scale(4)">${b}</g></svg>`;
}


/* ---------- Render ---------- */
const APELIDOS = [
  'meu amor', 'maravilhosa', 'gostosa', 'xuxu', 'sua linda',
  'pessoa incrível', 'minha vida', 'tesouro', 'minha flor',
  'dengo', 'fofa', 'minha gata', 'gatinha', 'lindeza',
  'minha rainha', 'minha alegria', 'amor', 'minha brisa',
  'minha luz', 'florzinha', 'minha graça', 'criatura linda',
  'magnífica', 'minha musa', 'minha deusa', 'amada',
  'perfeita', 'minha brisa do mar', 'bem', 'queridinha',
  'minha vampira', 'mãe de 5'
];

let currentApelido = null;
let greetTimer = null;

function greet() {
  if (!currentApelido) currentApelido = APELIDOS[Math.floor(Math.random() * APELIDOS.length)];
  const h = new Date().getHours();
  const g = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const el = $('greet');
  if (el) el.innerHTML = g + ', <em>' + escapeHtml(currentApelido) + '</em>';
}

function startGreetTicker() {
  if (greetTimer) clearInterval(greetTimer);
  // atualiza a cada 60s — pega a virada de Bom dia → Boa tarde → Boa noite
  greetTimer = setInterval(greet, 60 * 1000);
}

/* ---------- Alerta sonoro suave (Web Audio API, sem arquivo externo) ---------- */
let audioCtx = null;
function unlockAudioContext() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { console.warn('audio unlock failed:', e); }
}
async function playGentleChime() {
  try {
    if (state?.criticalReminders?.sound === false) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    const now = audioCtx.currentTime;
    // Dois tons em sequência: 880Hz (A5) e 1320Hz (E6) — intervalo de quinta, calmo
    const notes = [
      { freq: 880,  start: 0,    dur: 0.55 },
      { freq: 1320, start: 0.12, dur: 0.55 }
    ];
    notes.forEach(n => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = n.freq;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      // envelope ADSR suave: ataque 30ms, decay exponencial
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.05);
    });
  } catch (e) {
    console.warn('playGentleChime failed:', e);
  }
}

// Som distinto pro fim do break: quinta abaixo do bloco (E5+B5 ao invés de A5+E6).
// Timbre "voltar" mais grave que o "vitória" do bloco.
async function playBreakEndChime() {
  try {
    if (state?.criticalReminders?.sound === false) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes = [
      { freq: 660, start: 0,    dur: 0.45 },
      { freq: 990, start: 0.10, dur: 0.45 }
    ];
    notes.forEach(n => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = n.freq;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.16, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.05);
    });
  } catch (e) {
    console.warn('playBreakEndChime failed:', e);
  }
}

// V8.3 · Helpers de persistência de alerta (Lucas: "deve sempre persistir até ser marcado tomado")
async function _dismissReminderKeys(keysToAdd) {
  const today = todayISO();
  const cur = { ...(state.dismissedReminders || {}) };
  const dayList = new Set(cur[today] || []);
  for (const k of keysToAdd) dayList.add(k);
  cur[today] = [...dayList];
  // Limpa entradas de dias antigos (mantém só hoje + ontem)
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })();
  for (const day of Object.keys(cur)) {
    if (day !== today && day !== yesterday) delete cur[day];
  }
  state = await window.jardim.state.patch({ dismissedReminders: cur });
}

async function _getPendingReminderKeys(id) {
  // id: 'agua' ou 'remedio'. Retorna array de keys fired e NÃO dismissadas do dia atual
  const { runtime } = await window.jardim.reminders.get();
  const fired = runtime?.firedKeys || [];
  const today = todayISO();
  const dismissed = new Set((state.dismissedReminders || {})[today] || []);
  return fired.filter(k => {
    if (!k.startsWith(today + ':' + id + ':')) return false;
    const shortKey = k.substring(today.length + 1); // remove "YYYY-MM-DD:"
    return !dismissed.has(shortKey);
  });
}

let remedioBannerActive = false;
function showRemedioBanner() {
  let banner = document.getElementById('remedioBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'remedioBanner';
    banner.className = 'remedio-banner';
    banner.setAttribute('role', 'alert');
    banner.setAttribute('aria-live', 'assertive');
    banner.innerHTML = `
      <div class="remedio-banner-icon">${ICN('capsule')}</div>
      <div class="remedio-banner-text">
        <div class="remedio-banner-title">Hora do remédio</div>
        <div class="remedio-banner-sub">Cuida de você agora</div>
      </div>
      <div class="remedio-banner-actions">
        <button class="remedio-banner-snooze" type="button">Lembrar +5min</button>
        <button class="remedio-banner-ok" type="button">Tomei</button>
      </div>
    `;
    document.body.appendChild(banner);
    banner.querySelector('.remedio-banner-ok').addEventListener('click', async (e) => {
      banner.classList.remove('show');
      remedioBannerActive = false;
      document.body.classList.remove('has-remedio-banner');
      setTimeout(() => { if (banner) banner.remove(); }, 400);
      // Marca TODOS os keys de remédio do dia como dismissados
      try {
        const pending = await _getPendingReminderKeys('remedio');
        const shortKeys = pending.map(k => k.substring(todayISO().length + 1));
        if (shortKeys.length > 0) await _dismissReminderKeys(shortKeys);
      } catch (err) { console.warn('dismiss remedio failed:', err); }
      try { await recordMedicationTaken(e.currentTarget); }
      catch (err) { console.warn('[med] tracking failed', err); }
    });
    // V8.5 · Lembrar em 5min — esconde temporariamente, reaparece depois
    banner.querySelector('.remedio-banner-snooze').addEventListener('click', () => {
      banner.classList.remove('show');
      remedioBannerActive = false;
      document.body.classList.remove('has-remedio-banner');
      setTimeout(() => { if (banner) banner.remove(); }, 400);
      setTimeout(() => {
        // Re-mostra se ainda não foi dismissed
        _getPendingReminderKeys('remedio').then(pending => {
          if (pending.length > 0 && !remedioBannerActive) showRemedioBanner();
        });
      }, 5 * 60 * 1000);
    });
  }
  void banner.offsetWidth;
  banner.classList.add('show');
  remedioBannerActive = true;
  document.body.classList.add('has-remedio-banner');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHeader(state) {
  const li = levelInfo(state.xp);
  $('lvl').textContent = creatureName(li.idx) || li.name; // nome que a Pri deu, senão o nome do nível
  $('lvlEmoji').innerHTML = ICN('sparkles');
  if (li.last) {
    $('xpfill').style.width = '100%';
    $('xpnum').textContent = state.xp + ' xp';
  } else {
    const pct = Math.min(100, ((state.xp - li.min) / (li.next - li.min)) * 100);
    $('xpfill').style.width = pct + '%';
    $('xpnum').textContent = state.xp + ' / ' + li.next;
  }
  renderMini(state);
}

function renderPlant(state) {
  const li = levelInfo(state.xp);
  let st = li.idx;
  const TOP = LEVELS.length - 1; // nível do topo (dinâmico — o ovo empurrou os índices)
  // Sub-stages no nível do topo: aura conforme XP excedente.
  let treeCount = MAX_TREES;
  let fallenCount = state.gamification?.fallenTrees || 0;
  let liveTrees = 5;
  if (st === TOP) {
    const excess = Math.max(0, state.xp - LEVELS[TOP][1]);
    treeCount = Math.max(1, Math.min(MAX_TREES, 1 + Math.floor(excess / TREES_PER_XP)));
    fallenCount = Math.min(fallenCount, treeCount);
    liveTrees = treeCount - fallenCount;
  }
  // rotationSeed muda diariamente — animais "vão e vêm"
  const seed = hashStringToInt(dayKey());
  const hour = new Date().getHours();
  let tod = hour < 6 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : hour < 20 ? 'dusk' : 'night';
  // === Overrides de debug (Ctrl+Shift+D) ===
  if (window._mjDebugStage != null) st = window._mjDebugStage;
  if (window._mjDebugTrees != null) { treeCount = window._mjDebugTrees; fallenCount = Math.min(fallenCount, treeCount); liveTrees = treeCount - fallenCount; }
  if (window._mjDebugFallen != null) { fallenCount = Math.min(window._mjDebugFallen, treeCount); liveTrees = treeCount - fallenCount; }
  if (window._mjDebugTod) tod = window._mjDebugTod;
  // v1.5 · o narrador decide humor + fala juntos (blob fala e PARECE a mesma coisa).
  const n = narrate(state);
  let mood = n.mood;
  if (typeof window !== 'undefined' && window._mjDebugMood) mood = window._mjDebugMood;
  const plantEl = $('plant');
  // Sono: cochilo noturno (22h–5h) OU descanso forçado (pausa dos olhos). Uma reação de
  // cuidado (comer/brincar/reviver) tocando "acorda" ele. Renderiza pose real (asas recolhidas + olhos fechados).
  const careBusy = plantEl.classList.contains('care-feed') || plantEl.classList.contains('care-play') || plantEl.classList.contains('care-revive');
  const debugMood = typeof window !== 'undefined' && window._mjDebugMood;
  const forcedSleep = Date.now() < _sleepPoseUntil;
  const isEgg = !!_creatureTier(st).noFace; // ovo não tem pose de dormir
  const sleeping = !isEgg && (forcedSleep || isNightIdle()) && !careBusy && !blocoState && !breakState && !leituraState
    && (forcedSleep || Date.now() >= _speechSnoozeUntil) && (mood === 'tranquila' || mood === 'radiante') && !debugMood;
  const wasSleeping = plantEl.classList.contains('sleeping');
  plantEl.innerHTML = _creatureSVG(st, { mood, tod, sleep: sleeping });
  plantEl.setAttribute('data-stage', String(st));
  plantEl.setAttribute('data-tod', tod);
  plantEl.setAttribute('data-mood', mood);
  // Classe de humor dirige a animação CSS (respira/pula/murcha/squash + halo).
  plantEl.classList.remove('mood-radiante', 'mood-tranquila', 'mood-sede', 'mood-murcha', 'mood-escondida', 'health-low', 'health-mid');
  plantEl.classList.add('mood-' + mood);
  plantEl.setAttribute('data-glow', _creatureTier(st).glow || ''); // aura nos níveis do topo
  // label = nome que a Pri deu à forma atual; se não deu, o nome padrão da forma.
  const gl = $('gardenLabel'); if (gl) gl.textContent = creatureName(st) || li.name;
  renderCreatureFx(mood);
  // Média de vit ainda exposta como dado (um dos sinais do humor).
  const plants = state.gamification?.plants || {};
  const vitVals = ['water','reading','mobi','pilula'].map(k => plants[k]?.vit ?? 100);
  let avgVit = vitVals.reduce((a, b) => a + b, 0) / vitVals.length;
  if (typeof window !== 'undefined' && window._mjDebugVit != null) avgVit = window._mjDebugVit;
  plantEl.setAttribute('data-avg-vit', Math.round(avgVit));
  // Texto do stage: no nível 10 (Espírito), mostra o grau da aura (X/12) sem vocabulário de jardim.
  let stageText = STAGE_TEXT[st] || '';
  if (st === TOP) {
    if (treeCount < MAX_TREES) {
      stageText = `Espírito noturno · aura ${treeCount}/${MAX_TREES}`;
    } else {
      stageText = 'Espírito pleno ✨';
    }
  }
  $('stage').textContent = stageText;
  // "Dias de cuidado" (só cresce) — aparece a partir do 1º dia cuidado.
  const cdEl = $('careDays');
  if (cdEl) {
    const cd = state.gamification?.careDays || 0;
    cdEl.textContent = cd > 0 ? `🦇 ${cd} ${cd === 1 ? 'dia' : 'dias'} de cuidado` : '';
    cdEl.style.display = cd > 0 ? '' : 'none';
  }
  // Classe .sleeping dirige o balanço lento do sono (CSS). Solta um Zzz só na transição pra não floodar.
  plantEl.classList.toggle('sleeping', sleeping);
  if (sleeping && !wasSleeping) sleepZzz();
  renderSpeech(state, n, mood);
}

/* ---------- v1.5 · NARRADOR (o personagem fala uma coisa por vez) ---------- */
// Fala do personagem por humor, quando não há nada urgente/pílula.
// Frases de autocuidado / valorização / dicas — o personagem fala quando não há nada urgente.
// Toque nele pra ouvir outra (_carePhraseIdx avança).
const SELF_CARE = [
  'Respira fundo três vezes — só isso já ajuda.',
  'Bebeu água hoje? Vai lá, eu espero.',
  'Tá tudo bem ir devagar agora.',
  'Esse pensamento é só um pensamento.',
  'Já apareceu hoje. Isso conta.',
  'Solta os ombros — subiram de novo, né.',
  'Um passo pequeno ainda é um passo.',
  'Não precisa dar conta de tudo agora.',
  'Descansar não é preguiça, é manutenção.',
  'Trate-se como trataria uma amiga.',
  'Você não tá sozinha nisso, viu.',
  'Fez o básico? O básico bastou.',
  'A vontade costuma vir depois de começar.',
  'Comemora essa pequena — ela conta.',
  'Pausa de dois minutos também vale.',
  'Seu valor não depende do seu dia.',
  'Errar hoje não apaga o resto.',
  'Pé no chão. Você tá aqui.',
  'Cansaço é recado — vale ouvir.',
  'Não compara seu bastidor com a estreia dos outros.',
  'Bom o suficiente já é bom.',
  'Faz uma coisa que importa pra você.',
  'Baixa o volume dessa voz antiga.',
  'Recomeçar agora não te devolve ao zero.',
  'Comeu alguma coisa? Se não, come.',
  'Tá difícil hoje — e você tá aguentando.',
  'Gentileza com você cansa menos que dureza.',
  'Fecha os olhos um instante. Eu fico.',
];
let _carePhraseIdx = 0;
let _carePeekUntil = 0; // ao tocar no boneco, mostra uma frase de carinho por uns segundos
let _carePeekText = '';  // frase específica do peek (ex.: revive); vazio = usa carePhrase()
function carePhrase() {
  const seed = hashStringToInt(dayKey());
  return SELF_CARE[(seed + _carePhraseIdx) % SELF_CARE.length];
}
// Falas de quando ele revive por um toque (murcha/escondida → 1 carinho reanima).
const REVIVE_LINES = [
  'Voltei… obrigada por não desistir de mim. 🖤',
  'Ai… um carinho e eu já reanimo.',
  'Tava quase apagando — que bom que você chegou!',
  'Pronto, respirei fundo… cuida de você também?',
];

const SPEECH_IDLE = {
  radiante:  'Tô radiante — valeu por cuidar de mim!',
  tranquila: 'De boa com você por aqui.',
  sede:      'Tô com sede…',
  murcha:    'Tô meio pra baixo… um cuidado me anima.',
  escondida: 'Tava me escondendo… que bom que voltou!',
};
// Snooze em memória do "depois" (não persiste — some no reload, tudo bem).
let _speechSnoozeUntil = 0;
let _snoozeTimer = null;
// Crítico = água/remédio (os que ela mais esquece) → abrem o app do mini. Os demais só pulsam.
function _isCriticalReminder(id) { return id === 'agua' || id === 'remedio'; }
// "Fazer depois": esconde a fala do lembrete por N min e reprograma pra VOLTAR (o lembrete
// segue pendente). Ao voltar no mini, abre o app só se o pendente for crítico.
function snoozeSpeech(mins) {
  _speechSnoozeUntil = Date.now() + mins * 60000;
  if (_snoozeTimer) clearTimeout(_snoozeTimer);
  _snoozeTimer = setTimeout(async () => {
    _snoozeTimer = null; _speechSnoozeUntil = 0;
    try {
      let hit = null;
      for (const id of REMINDER_PRIORITY) { if ((await _getPendingReminderKeys(id)).length) { hit = id; break; } }
      if (!hit) return;
      if (document.body.classList.contains('mini')) {
        pulseMiniBubble();
        if (_isCriticalReminder(hit)) await expandFromMini();
        else { const badge = $('miniBadge'); if (badge) badge.classList.add('show'); }
      }
      await refreshSpeechAsync();
    } catch (e) { /* silencioso */ }
  }, mins * 60000);
}
// Janela curta de agradecimento logo após beber água.
let _justDrankUntil = 0;
// Nudge transitório reativo (café perto do limite, sugerir pausa depois do bloco…). Uma voz só:
// tem prioridade alta na narrate, mas some sozinho e não briga com os lembretes agendados.
let _batNudge = null; // { text, sub, mood, actions, until }
function setBatNudge(n, ms) {
  _batNudge = { mood: 'tranquila', actions: [], ...n, until: Date.now() + (ms || 9000) };
  try { renderPlant(state); } catch (e) {}
}

// Decide humor + fala + botões, por prioridade. Sync (o remédio entra async depois).
// #1 — Água: convite no começo do dia + imploração se passar do meio-dia sem beber nada.
const WATER_MORNING = [
  'Bom dia! Antes de começar o dia, pega tua garrafa de água? 💧',
  'Oi… primeiro a água. Enche a garrafa e deixa do teu lado hoje.',
  'Dia novo! Um golinho pra ligar o corpo — cadê a garrafa?',
  'Começa o dia por mim: pega água antes de tudo. Eu espero.',
];
const WATER_BEG = [
  'Humana… tô fraquejando sem água. Por favor… um copo? 🥺',
  'Nem um gole hoje ainda… as sombras secam sem você bebendo. Bebe?',
  'Tô definhando aqui. Só preciso que você beba uma água. Por mim?',
  'Meio-dia e nenhuma água… eu imploro: um copo agora, tá?',
];
const _pickPhrase = (arr) => arr[Math.floor(Math.random() * arr.length)];
function narrate(state) {
  const mood = computeMood(state);
  // Acabou de beber → agradece por uns segundos (mesmo que ainda esteja atrás da meta).
  if (Date.now() < _justDrankUntil) return { mood: 'radiante', text: 'Glub glub… valeu!', actions: [] };
  // Tocaram nele → fica ALEGRE (radiante) e fala uma frase de carinho por uns segundos.
  // (o toque é positivo — não pode ficar cinza/murcho enquanto solta coração)
  if (Date.now() < _carePeekUntil) return { mood: 'radiante', text: _carePeekText || carePhrase(), actions: [], care: true };
  // Nudge transitório (café/pausa) — some sozinho. Lembrete agendado ainda pode sobrepor via refreshSpeechAsync.
  if (_batNudge && Date.now() < _batNudge.until) return { mood: _batNudge.mood, text: _batNudge.text, sub: _batNudge.sub, actions: _batNudge.actions };
  const today = dayKey();
  // #1 — Água no começo do dia / imploração após o meio-dia sem beber nada.
  const _hour = new Date().getHours();
  const _waterToday = (state.water && state.water.log && state.water.log[today]) || 0;
  if (_waterToday === 0) {
    if (_hour >= 12 && _hour < 22) {
      return { mood: 'sede', text: _pickPhrase(WATER_BEG),
        actions: [{ id: 'water-go', label: 'Vou beber agora', xp: '', icon: 'check', kind: 'solid' }] };
    }
    if (_hour >= 5 && _hour < 11) {
      return { mood: 'radiante', text: _pickPhrase(WATER_MORNING), sub: 'Um golinho pra ligar o dia.',
        actions: [{ id: 'water-go', label: 'Vou pegar', icon: 'check', kind: 'solid' }] };
    }
  }
  // NOTA: lembretes (água/remédio/leitura/mobi/atenção) NÃO entram aqui — são dirigidos por
  // refreshSpeechAsync() só quando disparam de verdade. Aqui é o estado "sem alerta pendente".
  const caf = state.negativeLimits?.caffeine;
  const coffeeOver = !!(caf && caf.enabled && (caf.log?.[today] || []).reduce((a, e) => a + (e.doses || 1), 0) > (caf.dailyLimit || 3));
  const pilulaTaken = state.pilulaTakenDate === today;

  if (coffeeOver) return { mood: 'murcha', text: 'Café demais hoje… bora com calma?',
    actions: [{ id: 'dismiss', label: 'Tá bom', icon: 'check', kind: 'ghost' }] };
  if (!pilulaTaken) {
    const p = pilulaDoDia(state.pilulaOffset || 0);
    const favs = state.pilulaExtras?.favorites || [];
    const isFav = favs.includes(p.id);
    const isCustom = typeof p.id === 'string' && p.id.startsWith('cus-');
    const actions = [
      { id: 'pilula-take', label: 'Vou levar', xp: '+10', icon: 'check', kind: 'solid' },
      { id: 'pilula-next', icon: 'chevron', kind: 'ghost', iconOnly: true, title: 'Próxima' },
      { id: 'pilula-fav', icon: 'star', kind: isFav ? 'solid' : 'ghost', iconOnly: true, title: isFav ? 'Favorita' : 'Favoritar' },
      { id: 'pilula-create', label: 'Criar', icon: 'note', kind: 'ghost' },
    ];
    if (isCustom) actions.push({ id: 'pilula-del', icon: 'x', kind: 'ghost', iconOnly: true, title: 'Apagar' });
    return { mood, text: p.title, sub: p.body, actions };
  }
  // Sem nada urgente: se ele está pra baixo, mostra o estado (pede cuidado); senão, frase de autocuidado.
  if (mood === 'murcha' || mood === 'escondida') return { mood, text: SPEECH_IDLE[mood], actions: [] };
  return { mood, text: carePhrase(), actions: [], care: true };
}

function renderSpeech(state, n, moodOverride) {
  const box = $('creatureSpeech');
  if (!box) return;
  n = n || narrate(state);
  const txt = $('speechText');
  const acts = $('speechActions');
  if (txt) {
    let html = `<span class="speech-line">${escapeHtml(n.text)}</span>`;
    if (n.sub) html += `<span class="speech-sub">${escapeHtml(n.sub)}</span>`;
    txt.innerHTML = html;
  }
  if (acts) acts.innerHTML = (n.actions || []).map(a => {
    const cls = `speech-btn ${a.kind === 'solid' ? 'solid' : 'ghost'}${a.iconOnly ? ' icon-only' : ''}`;
    if (a.iconOnly) return `<button class="${cls}" data-act="${a.id}" type="button" title="${escapeHtml(a.title || '')}" aria-label="${escapeHtml(a.title || '')}">${ICN(a.icon)}</button>`;
    return `<button class="${cls}" data-act="${a.id}" type="button">${ICN(a.icon)}<span>${escapeHtml(a.label)}${a.xp ? ` <em>${a.xp}</em>` : ''}</span></button>`;
  }).join('');
  box.setAttribute('data-mood', moodOverride || n.mood);
  box.classList.toggle('has-actions', (n.actions || []).length > 0);
}

// Fala de cada lembrete quando ele DISPARA de verdade (na voz do personagem, estilo Finch).
const REMINDER_SPEECH = {
  remedio: { mood: 'murcha',    text: 'Hora do remédio — cuida de você agora.', okId: 'med-ok',     ok: 'Tomei',   laterId: 'rem-later' },
  agua:    { mood: 'sede',      text: 'Tô com sede… bora beber uma água?',        okId: 'agua-ok',    ok: 'Vou beber',  laterId: 'agua-later' },
  leitura: { mood: 'tranquila', text: 'Que tal uns minutinhos de leitura?',      okId: 'leitura-go', ok: 'Bora ler', laterId: 'leitura-later' },
  mobi:    { mood: 'tranquila', text: 'Levanta e mexe o corpo comigo?',          okId: 'mobi-go',    ok: 'Bora',    laterId: 'mobi-later' },
  atencao: { mood: 'tranquila', text: 'Olha 20s pra longe — descansa a vista.',  okId: 'atencao-go', ok: 'Ok',      laterId: 'atencao-later' },
  carregar_dia: { mood: 'radiante', text: 'Bom dia! Bora carregar o dia? Sua pílula te espera.', okId: 'carregar-go', ok: 'Bora', laterId: 'carregar-later' },
  foco:    { mood: 'tranquila', text: 'Bora um bloco de foco comigo? Um tempo só seu.', okId: 'foco-go', ok: 'Bora', laterId: 'foco-later' },
  fechar_dia: { mood: 'tranquila', text: 'Como foi hoje? Bora registrar antes de dormir.', okId: 'fechar-go', ok: 'Registrar', laterId: 'fechar-later' },
};
// Ordem em que o morcego escolhe QUAL pedir quando vários dispararam (uma voz só).
const REMINDER_PRIORITY = ['remedio', 'agua', 'carregar_dia', 'leitura', 'mobi', 'atencao', 'foco', 'fechar_dia'];

// Override async: se ALGUM lembrete disparou (fired e não atendido), o personagem PEDE aquele
// cuidado com a fala + botões. Se nenhum pendente, não mexe (narrate/idle já está mostrando).
async function refreshSpeechAsync() {
  try {
    if (Date.now() < _speechSnoozeUntil) return;
    let hit = null;
    for (const id of REMINDER_PRIORITY) {
      const pending = await _getPendingReminderKeys(id);
      if (pending.length) { hit = id; break; }
    }
    if (!hit) return;
    const c = REMINDER_SPEECH[hit];
    const txt = $('speechText'), acts = $('speechActions'), box = $('creatureSpeech');
    if (txt) txt.innerHTML = `<span class="speech-line">${escapeHtml(c.text)}</span>`;
    if (acts) acts.innerHTML =
      `<button class="speech-btn solid" data-act="${c.okId}" type="button">${ICN('check')}<span>${escapeHtml(c.ok)}</span></button>` +
      `<button class="speech-btn ghost" data-act="${c.laterId}" type="button">${ICN('clock')}<span>Depois</span></button>`;
    if (box) { box.setAttribute('data-mood', c.mood); box.classList.add('has-actions'); }
    // Acopla a CARA do blob ao lembrete (sede/murcha/etc) — no personagem GRANDE e no MINI.
    const st = levelInfo(state.xp).idx;
    const plantEl = $('plant');
    if (plantEl) {
      plantEl.innerHTML = _creatureSVG(st, { mood: c.mood });
      plantEl.classList.remove('mood-radiante', 'mood-tranquila', 'mood-sede', 'mood-murcha', 'mood-escondida');
      plantEl.classList.add('mood-' + c.mood);
      plantEl.setAttribute('data-mood', c.mood);
      renderCreatureFx(c.mood);
    }
    // Mini-bolha: mesmo humor do grande (senão ficam divergentes com lembrete pendente).
    const miniFace = $('miniFace'), miniView = $('miniView'), miniBub = $('miniBubble');
    if (miniFace) miniFace.innerHTML = _creatureSVG(st, { mood: c.mood });
    if (miniView) miniView.setAttribute('data-mood', c.mood);
    if (miniBub) miniBub.className = 'mini-bubble mood-' + c.mood;
  } catch (e) { /* silencioso */ }
}
// Dispensa (marca como atendidos) os keys pendentes de um lembrete.
async function dismissReminder(id) {
  const pending = await _getPendingReminderKeys(id);
  const shortKeys = pending.map(k => k.substring(todayISO().length + 1));
  if (shortKeys.length) await _dismissReminderKeys(shortKeys);
}

/* ---------- Ações da fala (reaproveitam handlers existentes) ---------- */
async function addWaterOne(srcEl) {
  const cfg = getWaterCfg();
  const today = todayISO();
  const cur = Math.max(0, Math.min(cfg.goalUnits, cfg.log?.[today] || 0));
  if (cur >= cfg.goalUnits) return;
  const target = cur + 1;
  await setWaterToday(target);
  if (target * cfg.unitMl >= cfg.goalMl && state.water?.bonusDate !== today) {
    state = await window.jardim.state.patch({ water: { ...(state.water || {}), bonusDate: today } });
    await awardHabit('agua', srcEl);
    await bumpPlantVit('water', 15, srcEl);
    window.jardim.notify('Meta de água cumprida', 'Hidratada e feliz. 💧');
  }
  await recordActionDay();
  await checkAchievements('water');
  await refreshAll();
}

async function takeMedicationFromSpeech(srcEl) {
  try {
    const pending = await _getPendingReminderKeys('remedio');
    const shortKeys = pending.map(k => k.substring(todayISO().length + 1));
    if (shortKeys.length > 0) await _dismissReminderKeys(shortKeys);
  } catch (e) { console.warn('dismiss remedio failed', e); }
  try { await recordMedicationTaken(srcEl); } catch (e) { console.warn('[med] tracking failed', e); }
  const banner = document.getElementById('remedioBanner');
  if (banner) { banner.classList.remove('show'); remedioBannerActive = false; document.body.classList.remove('has-remedio-banner'); setTimeout(() => banner.remove(), 400); }
  await refreshAll();
}

async function takePilulaFromSpeech(srcEl) {
  await awardHabit('pilula', srcEl);
  const today = dayKey();
  const yesterday = dayKeyOffset(-1);
  const continuingStreak = (state.stats?.lastPilulaDay || null) === yesterday;
  const newStreak = continuingStreak ? (state.stats?.pilulaStreak || 0) + 1 : 1;
  const best = Math.max(state.stats?.pilulaBestStreak || 0, newStreak);
  state = await window.jardim.state.patch({
    pilulaTakenDate: today,
    stats: { ...state.stats, pilulaStreak: newStreak, pilulaBestStreak: best, lastPilulaDay: today }
  });
  await bumpPlantVit('pilula', 15, srcEl);
  await recordActionDay();
  await checkAchievements('pilula');
  await refreshAll();
}

async function nextPilulaFromSpeech() {
  state = await window.jardim.state.patch({ pilulaOffset: (state.pilulaOffset || 0) + 1 });
  await refreshAll();
}
async function togglePilulaFav() {
  const p = pilulaDoDia(state.pilulaOffset || 0);
  const cur = state.pilulaExtras?.favorites || [];
  const next = cur.includes(p.id) ? cur.filter(id => id !== p.id) : [...cur, p.id];
  state = await window.jardim.state.patch({ pilulaExtras: { ...state.pilulaExtras, favorites: next } });
  renderPlant(state);
}
async function deletePilulaCustom() {
  const p = pilulaDoDia(state.pilulaOffset || 0);
  if (!(typeof p.id === 'string' && p.id.startsWith('cus-'))) return;
  const custom = (state.pilulaExtras?.custom || []).filter(c => c.id !== p.id);
  const favs = (state.pilulaExtras?.favorites || []).filter(id => id !== p.id);
  state = await window.jardim.state.patch({ pilulaExtras: { ...state.pilulaExtras, custom, favorites: favs } });
  await refreshAll();
}

// Preenche todos os [data-icon] com o ícone inline correspondente.
function applyStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICN(el.dataset.icon); });
}

// Partículas de humor sobre o personagem (pesquisa Companheiro): ✦ sobem no radiante;
// •  violeta caem quando ele quer algo / está pra baixo (murcha/escondida/sede).
function renderCreatureFx(mood) {
  const fx = $('creatureFx');
  if (!fx) return;
  let html = '';
  if (mood === 'radiante') {
    for (let i = 0; i < 4; i++) html += `<span class="cfx cfx-up" style="left:${14 + i * 23}%;animation-delay:${(i * 0.45).toFixed(2)}s">✦</span>`;
  } else if (mood === 'murcha' || mood === 'escondida' || mood === 'sede') {
    for (let i = 0; i < 3; i++) html += `<span class="cfx cfx-down" style="left:${24 + i * 26}%;animation-delay:${(i * 0.6).toFixed(2)}s">•</span>`;
  }
  fx.innerHTML = html;
}

// Explosão de coraçõezinhos ao tocar no personagem (afeto).
function burstHearts() {
  const fx = $('creatureFx');
  if (!fx) return;
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('span');
    s.className = 'cfx cfx-heart';
    s.textContent = '♥';
    s.style.left = (28 + i * 12) + '%';
    s.style.animationDelay = (i * 0.08).toFixed(2) + 's';
    fx.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }
}

// Reação one-shot do personagem a uma interação. kind: 'perk' (feliz/pulo) | 'nod' (ok/aceno).
function reactBlob(kind) {
  const el = $('plant');
  if (!el) return;
  const cls = kind === 'nod' ? 'blob-nod' : kind === 'grumble' ? 'blob-grumble' : 'blob-perk';
  el.classList.remove('blob-perk', 'blob-nod', 'blob-grumble');
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 750);
}

// Sons DO PERSONAGEM — os mesmos do Widget Companheiro (~/.hammerspoon/sounds/criatura).
// 'talk' = fala normal (1-5, vol .55) · 'complain' = grunhido de reclamar (evil1/evil2, vol .75).
function playCreatureSound(kind) {
  try {
    if (state?.criticalReminders?.sound === false) return;
    const complain = kind === 'complain';
    const pool = complain ? ['evil1', 'evil2'] : ['1', '2', '3', '4', '5'];
    const name = pool[Math.floor(Math.random() * pool.length)];
    const a = new Audio('../build/audio/creature/' + name + '.mp3');
    a.volume = complain ? 0.75 : 0.55;
    a.play().catch(() => {});
  } catch (e) { /* silencioso */ }
}

/* ---------- v1.6 · MECÂNICAS DE CUIDADO (modelo Finch · reciprocidade gentil) ----------
   Cada hábito REAL vira um gesto de cuidado VISÍVEL no morcego — sem punição/culpa:
   - feed   = água / remédio      → uma frutinha sobe até ele e ele mastiga (barriga brilha)
   - play   = mobilidade          → pirueta/rolamento no ar (ele brinca com você)
   - sleep  = pausa dos olhos / fim do dia → dorme pendurado de cabeça pra baixo (Zzz)
   - revive = 1 toque quando ele está murcho/escondido → reanima na hora (NUNCA morre)
   "Dias de cuidado" (careDays) só CRESCEM: aversão-à-perda gentil, sem shame de streak.
   IMPORTANTE (anti-overjustification): estas animações NÃO dão XP extra — o XP já vem do
   próprio hábito. Recompensar cada gole mataria a motivação intrínseca (pesquisa §PENDENTE-1). */

// Animação one-shot do personagem — vence a animação de humor por alguns ms (como reactBlob).
// A classe fica no #plant e sobrevive ao re-render (renderPlant só troca innerHTML/mood-*).
function playCareAnimation(kind) {
  const el = $('plant');
  if (!el) return;
  // Uma reação de cuidado "acorda" o morcego: tira a pose de sono pra não brigar com a animação.
  el.classList.remove('sleeping', 'care-feed', 'care-play', 'care-revive');
  _sleepPoseUntil = 0;
  void el.offsetWidth; // reinicia a animação
  el.classList.add('care-' + kind);
  const dur = kind === 'play' ? 1400 : kind === 'revive' ? 1100 : 900;
  setTimeout(() => el.classList.remove('care-' + kind), dur);
}

// Frutinha que sobe até a boca do morcego (alimentar). Some sozinha.
function flyTreat(emoji) {
  const fx = $('creatureFx');
  if (!fx) return;
  const s = document.createElement('span');
  s.className = 'cfx cfx-treat';
  s.textContent = emoji || '🍇';
  s.style.left = (40 + Math.random() * 18).toFixed(0) + '%';
  fx.appendChild(s);
  setTimeout(() => s.remove(), 1000);
}

// Zzz do soninho (dormir/descanso).
function sleepZzz() {
  const fx = $('creatureFx');
  if (!fx) return;
  for (let i = 0; i < 3; i++) {
    const s = document.createElement('span');
    s.className = 'cfx cfx-zzz';
    s.textContent = 'z';
    s.style.left = (54 + i * 7) + '%';
    s.style.animationDelay = (i * 0.5).toFixed(2) + 's';
    fx.appendChild(s);
    setTimeout(() => s.remove(), 2800);
  }
}

// Celebra um cuidado real na pele do personagem (visual; som fica a cargo de quem chama,
// pra não duplicar com os sons dos botões da fala).
function celebrateCare(kind) {
  if (kind === 'feed') { flyTreat('🍇'); setTimeout(() => playCareAnimation('feed'), 240); }
  else if (kind === 'play') playCareAnimation('play');
  else if (kind === 'sleep') { sleepZzz(); }
}

// Faz o morcego "descansar" por alguns segundos: asas recolhidas + olhos fechados + Zzz
// (pausa dos olhos / fim do dia). renderPlant lê _sleepPoseUntil e desenha a pose de sono real.
let _sleepPoseUntil = 0;
function restCreature(ms) {
  _sleepPoseUntil = Date.now() + (ms || 5000);
  try { renderPlant(state); } catch (e) {}
  const zzz = setInterval(sleepZzz, 2600);
  setTimeout(() => {
    clearInterval(zzz);
    if (Date.now() >= _sleepPoseUntil) { try { renderPlant(state); } catch (e) {} }
  }, ms || 5000);
}

// É noite (idle "fim do dia")? Ele cochila sozinho quando não há nada rodando.
function isNightIdle() {
  const h = (new Date().getHours() + (typeof window !== 'undefined' && window._mjDebugHourOffset || 0)) % 24;
  return h >= 22 || h < 5;
}

// "Dias de cuidado" — contador monotônico. NUNCA zera (nem rollover, nem inação).
// Conta 1 vez por dia em que houve QUALQUER cuidado (chamado dentro de recordActionDay).
async function bumpCareDays() {
  const today = dayKey();
  const g = state.gamification || {};
  if (g.careDaysLastDay === today) return g.careDays || 0;
  const next = (g.careDays || 0) + 1;
  state = await window.jardim.state.patch({
    gamification: { ...g, careDays: next, careDaysLastDay: today }
  });
  return next;
}

function hashStringToInt(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const MINI_RING_C = 2 * Math.PI * 21; // circunferência do ring (r=21) ≈ 131.95
function setMiniRing(pct, color) {
  const el = $('miniRingFill');
  if (!el) return;
  const p = Math.max(0, Math.min(100, pct));
  el.style.strokeDasharray = MINI_RING_C.toFixed(2);
  el.style.strokeDashoffset = (MINI_RING_C * (1 - p / 100)).toFixed(2);
  if (color) el.style.stroke = color;
  else el.style.removeProperty('stroke');
}

function renderMini(state) {
  const view = $('miniView');
  if (!view) return;
  const li = levelInfo(state.xp);
  const st = li.idx;
  let mood = narrate(state).mood; // MESMA fonte do personagem grande (renderPlant) — antes usava só computeMood e divergia
  if (typeof window !== 'undefined' && window._mjDebugMood) mood = window._mjDebugMood;

  // Carinha do blob (reusa o mesmo render do jardim central)
  const face = $('miniFace');
  if (face) face.innerHTML = _creatureSVG(st, { mood });
  view.setAttribute('data-mood', mood);
  const bub = $('miniBubble');
  if (bub) bub.className = 'mini-bubble mood-' + mood;
  const glyph = $('miniGlyph');

  view.classList.remove('running-bloco', 'running-break', 'running-leitura');
  if (blocoState) {
    view.classList.add('running-bloco');
    setMiniRing(((blocoState.totalSecs - blocoState.secsLeft) / blocoState.totalSecs) * 100, '#db2b3f');
    if (glyph) { glyph.textContent = blocoState.running ? '⏱' : '⏸'; glyph.classList.add('show'); }
  } else if (breakState) {
    view.classList.add('running-break');
    setMiniRing(((breakState.totalSecs - breakState.secsLeft) / breakState.totalSecs) * 100, '#8b7378');
    if (glyph) { glyph.textContent = '🍃'; glyph.classList.add('show'); }
  } else if (leituraState) {
    view.classList.add('running-leitura');
    setMiniRing(((leituraState.totalSecs - leituraState.secsLeft) / leituraState.totalSecs) * 100, '#c08a3a');
    if (glyph) { glyph.textContent = '📖'; glyph.classList.add('show'); }
  } else {
    // Sem timer: ring mostra progresso de XP do nível atual.
    const pct = li.last ? 100 : Math.min(100, ((state.xp - li.min) / (li.next - li.min)) * 100);
    setMiniRing(pct, null);
    if (glyph) { glyph.textContent = ''; glyph.classList.remove('show'); }
  }
}

// Nudge visual da bolha quando um lembrete crítico dispara em mini.
function pulseMiniBubble() {
  const bub = $('miniBubble');
  if (!bub) return;
  bub.classList.remove('mini-nudge');
  void bub.offsetWidth;
  bub.classList.add('mini-nudge');
  setTimeout(() => bub.classList.remove('mini-nudge'), 4200);
}

let miniTickTimer = null;
function ensureMiniTick() {
  const isMini = document.body.classList.contains('mini');
  const needsTick = isMini && (blocoState || breakState || leituraState);
  if (needsTick && !miniTickTimer) {
    miniTickTimer = setInterval(() => renderMini(state), 1000);
  } else if (!needsTick && miniTickTimer) {
    clearInterval(miniTickTimer);
    miniTickTimer = null;
  }
}

async function applyMiniMode(mode) {
  // Fix v1.1: fecha qualquer modal aberto ANTES de trocar — evita modal preso na mini-janela.
  // Histórico: bug do cycle "como foi hoje?" sem como fechar em mini (HANDOFF v1.0.4 backlog).
  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) closeModal();
  document.body.classList.toggle('mini', mode === 'mini');
  const btn = $('btnMini');
  if (btn) {
    btn.innerHTML = ICN(mode === 'mini' ? 'chevron' : 'minimize');
    btn.title = mode === 'mini' ? 'Expandir' : 'Modo compacto';
  }
  renderMini(state);
  ensureMiniTick();
  await renderReminders();
  const pinned = await window.jardim.win.getAlwaysOnTop();
  applyPinVisual(pinned);
}

function applyPinVisual(pinned) {
  const btn = $('btnPin');
  if (!btn) return;
  const isMini = document.body.classList.contains('mini');
  const effective = pinned || isMini;
  btn.innerHTML = ICN('pin');
  btn.classList.toggle('pinned', effective);
  btn.disabled = isMini;
  btn.title = isMini
    ? 'Sempre na frente (modo compacto)'
    : (pinned ? 'Desfixar · voltar a ser janela normal' : 'Fixar na frente de tudo');
}

/* ---------- Reminders UI ---------- */

const REMINDER_ORDER = ['carregar_dia', 'agua', 'remedio', 'leitura', 'mobi', 'atencao', 'foco', 'fechar_dia'];

function formatNextHint(next, runtime) {
  const now = Date.now();
  if (runtime?.snoozedUntil && now < runtime.snoozedUntil) {
    const min = Math.ceil((runtime.snoozedUntil - now) / 60000);
    if (min >= 60) return `Pausado por ${Math.floor(min / 60)}h${String(min % 60).padStart(2,'0')}`;
    return `Pausado por ${min}min`;
  }
  if (!next) return 'Nada agendado';
  const h = Math.floor(next.delta / 60);
  const m = next.delta % 60;
  if (h === 0 && m === 0) return 'Agora';
  if (h === 0) return `Próximo em ${m}min`;
  return `Próximo em ${h}h${String(m).padStart(2,'0')}`;
}

async function renderReminders() {
  const { runtime } = await window.jardim.reminders.get();
  const next = await window.jardim.reminders.nextInfo();
  const txt = formatNextHint(next, runtime);
  const fullTxt = next && next.label ? `Próximo: ${next.label} · ${txt}` : txt;
  const hint = $('nextHint');
  if (hint) hint.textContent = fullTxt;
  // Mini-bolha: tooltip = próximo lembrete.
  const bub = $('miniBubble');
  if (bub) bub.title = fullTxt;
  await updateMiniBadge();
}

// Badge da mini-bolha = nudge pra abrir. Acende quando há água/remédio pendente (disparado, não atendido).
async function updateMiniBadge() {
  const badge = $('miniBadge');
  if (!badge) return;
  try {
    const [agua, rem] = await Promise.all([
      _getPendingReminderKeys('agua'),
      _getPendingReminderKeys('remedio'),
    ]);
    badge.classList.toggle('show', (agua.length + rem.length) > 0);
  } catch (e) { /* silencioso */ }
}

/* ---------- Modal (scrim) ---------- */
function openModal(html, title, opts = {}) {
  const scrim = $('scrim');
  const panel = $('scrimPanel');
  panel.dataset.modal = opts.modalKey || '';
  panel.innerHTML = `
    <div class="scrim-head">
      <div class="scrim-title">${title || ''}</div>
      <button class="scrim-close" type="button" aria-label="Fechar">×</button>
    </div>
    <div class="scrim-content">${html}</div>
  `;
  scrim.classList.remove('hidden');
  panel.querySelector('.scrim-close').addEventListener('click', closeModal);
  scrim.addEventListener('click', scrimBackdropClick);
  document.addEventListener('keydown', escClose);
  return panel.querySelector('.scrim-content');
}

function flashSaved() {
  const panel = $('scrimPanel');
  if (!panel) return;
  let toast = panel.querySelector('.saved-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'saved-toast';
    panel.appendChild(toast);
  }
  toast.textContent = '✓ Salvo';
  toast.classList.remove('show');
  void toast.offsetWidth;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 1400);
}
function closeModal() {
  $('scrim').classList.add('hidden');
  $('scrim').removeEventListener('click', scrimBackdropClick);
  document.removeEventListener('keydown', escClose);
  if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
  if (activeTimeout) { clearTimeout(activeTimeout); activeTimeout = null; }
}
function scrimBackdropClick(e) {
  if (e.target === $('scrim')) {
    const key = $('scrimPanel').dataset.modal;
    if (key === 'settings') return;
    closeModal();
  }
}
function escClose(e) { if (e.key === 'Escape') closeModal(); }

let activeTimer = null;
let activeTimeout = null;

/* ---------- Award (xp helper) ---------- */
function floatXP(srcEl, amount) {
  const f = document.createElement('div');
  f.className = 'xp-float';
  f.textContent = '+' + amount;
  const r = srcEl ? srcEl.getBoundingClientRect() : { left: window.innerWidth/2, top: window.innerHeight/2, width: 0 };
  f.style.left = (r.left + (r.width || 0) / 2 - 18) + 'px';
  f.style.top = (r.top - 8) + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1500);
}
// v1.5 · timestamp do último cuidado → perk-up (blob fica radiante e dá um pulinho).
let _lastCareTs = 0;
function _pulseBlob() {
  const el = $('plant');
  if (!el) return;
  el.classList.remove('blob-perk');
  void el.offsetWidth; // reflow pra reiniciar a animação
  el.classList.add('blob-perk');
  setTimeout(() => el.classList.remove('blob-perk'), 700);
}

// v1.8 · XP simplificado: cada HÁBITO de autocuidado vale o MESMO e conta 1×/dia (consistência >
// volume, sem grind). Bônus de "dia redondo" ao completar vários hábitos no mesmo dia.
const CARE_XP = 15;
const DIA_REDONDO_N = 5;    // nº de hábitos no dia pra ganhar o bônus
const DIA_REDONDO_XP = 25;
const TREINO_XP = 30;       // treino é esforço maior; XP próprio 1×/dia (fora do contador de dia-redondo)
async function awardHabit(key, srcEl) {
  const today = dayKey();
  const done = (state.xpCredits && state.xpCredits.day === today) ? (state.xpCredits.keys || []) : [];
  if (done.includes(key)) return; // esse hábito já deu XP hoje
  const keys = [...done, key];
  state = await window.jardim.state.patch({ xpCredits: { day: today, keys } });
  await award(CARE_XP, srcEl);
  if (keys.length === DIA_REDONDO_N) await award(DIA_REDONDO_XP, srcEl); // dia redondo 🎉
}

// Check-in vindo do celular (inbox). Aplica pelo MESMO caminho da UI (idempotente),
// com dedupe por id pra nunca contar duas vezes. Devolve true se pode ser deletado do inbox.
const _priKey = (it) => it.id || ('p' + (it.createdAt || ''));
async function applyInboxEvent(ev) {
  if (!ev || !ev.id) return true; // inválido → deixa deletar
  const seen = (state.sync && state.sync.consumedIds) || [];
  if (seen.includes(ev.id)) return true; // já apliquei antes
  try {
    if (ev.type === 'checkin' && ev.habit) {
      // Roteia pelo HANDLER REAL de cada hábito (não só awardHabit) pra o streak/dias-de-cuidado
      // avançarem igual quando marca no PC. Todos idempotentes por dia.
      const h = ev.habit;
      if (h === 'agua') await addWaterOne();
      else if (h === 'cafe') { const cfg = state.negativeLimits && state.negativeLimits.caffeine; if (cfg) await addNegLimitDose('caffeine', cfg.defaultPresetId || (cfg.presets && cfg.presets[0] && cfg.presets[0].id)); }
      else if (h === 'remedio') await recordMedicationTaken();                                   // log + streakDays + careDays (idempotente)
      else if (h === 'pilula') { if (state.pilulaTakenDate !== dayKey()) await takePilulaFromSpeech(); } // streak da pílula (guarda p/ não resetar se repetir)
      else { await awardHabit(h); await recordActionDay(); }                                     // mobi/leitura/atencao: XP + dias de cuidado
    } else if (ev.type === 'priority') {
      const intents = [...(state.intents || [])];
      if (ev.action === 'add') {
        if (!intents.some(x => _priKey(x) === ev.pid)) intents.push({ id: ev.pid, text: (ev.text || '').slice(0, 240), done: false, createdAt: ev.ts || Date.now() });
        state = await window.jardim.state.patch({ intents });
      } else if (ev.action === 'toggle') {
        const it = intents.find(x => _priKey(x) === ev.pid);
        if (it) { const was = !!it.done; it.done = (ev.done != null ? !!ev.done : !was); state = await window.jardim.state.patch({ intents }); if (!was && it.done) await awardHabit('prioridade'); }
      } else if (ev.action === 'del') {
        const i = intents.findIndex(x => _priKey(x) === ev.pid);
        if (i >= 0) { intents.splice(i, 1); state = await window.jardim.state.patch({ intents }); }
      }
      try { renderPrioridades(); } catch (e) {}
    } else if (ev.type === 'note') {
      const items = [...((state.notes && state.notes.items) || [])];
      if (ev.action === 'save') {
        const now = ev.ts || Date.now(), up = ev.updatedAt || now;
        const idx = items.findIndex(n => n.id === ev.nid);
        if (idx >= 0) { if (up >= (items[idx].updatedAt || 0)) items[idx] = { ...items[idx], title: (ev.title || '').slice(0, 200), body: (ev.body || '').slice(0, 20000), updatedAt: up }; }
        else items.push({ id: ev.nid, title: (ev.title || '').slice(0, 200), body: (ev.body || '').slice(0, 20000), tags: [], createdAt: now, updatedAt: up });
        state = await window.jardim.state.patch({ notes: { ...(state.notes || {}), items } });
      } else if (ev.action === 'del') {
        const i = items.findIndex(n => n.id === ev.nid);
        if (i >= 0) { items.splice(i, 1); state = await window.jardim.state.patch({ notes: { ...(state.notes || {}), items } }); }
      }
      try { renderNotes(); } catch (e) {}
    } else if (ev.type === 'skincare' && (ev.routine === 'am' || ev.routine === 'pm')) {
      const sc = skinCfg(); const today = dayKey();
      const log = sc.log[today] = sc.log[today] || {};
      if (!log[ev.routine]) { log[ev.routine] = true; state = await window.jardim.state.patch({ skincare: sc }); await awardHabit('skincare_' + ev.routine); await recordActionDay(); }
      try { renderSkincare(); } catch (e) {}
    } else if (ev.type === 'finpay' && ev.rowId) {
      const target = ev.paid ? 'Pago' : 'Previsto';
      const rows = finRows().map(r => r.id === ev.rowId ? { ...r, status: target } : r);
      await finPatch(rows);
      try { renderFinanceiro(); if (document.getElementById('finFull') && document.getElementById('finFull').classList.contains('show')) renderFinFull(); } catch (e) {}
    } else { return true; } // tipo desconhecido → deleta
  } catch (e) { console.warn('[inbox] aplicar falhou', ev, e); return false; }
  const ids = [...seen, ev.id].slice(-400);
  state = await window.jardim.state.patch({ sync: { ...(state.sync || {}), consumedIds: ids } });
  return true;
}
async function _handleInboxBatch(events) {
  const applied = [];
  for (const ev of (events || [])) { if (await applyInboxEvent(ev)) applied.push(ev.id); }
  if (applied.length) {
    try { await refreshAll(); } catch (_) {}
    try { await window.jardim.sync.consumeInbox(applied.filter(Boolean)); } catch (_) {}
  }
}

function _stageKey(st) { const t = _creatureTier(st); return t.asset + (t.glow || ''); }
async function award(amount, srcEl) {
  if (amount > 0) _lastCareTs = Date.now();
  const prevStage = _stageKey(levelInfo(state.xp ?? 0).idx);
  state = await window.jardim.state.patch({ xp: Math.max(0, (state.xp ?? 0) + amount) });
  renderHeader(state);
  renderPlant(state);
  if (amount > 0) _pulseBlob();
  if (srcEl) floatXP(srcEl, amount);
  // Evoluiu de ESTÁGIO (forma ou glow mudou)? → celebra; se for forma nova (não-ovo), pede nome.
  if (amount > 0) {
    const newSt = levelInfo(state.xp).idx;
    if (_stageKey(newSt) !== prevStage) await onEvolve(newSt);
  }
}

// Evolução: novo estágio. Celebra sempre; ovo não pede nome; forma nova sem nome → pede.
async function onEvolve(st) {
  celebrateCare('play');
  reactBlob('perk');
  playCreatureSound('talk');
  if (_creatureTier(st).noFace) return;      // ovo não pede nome
  if (!creatureName(st)) await promptNameOnce(st);
}
// Abre o naming e marca a forma como "já perguntei" (pra o init não re-perguntar se ela pular).
async function promptNameOnce(st) {
  const key = _creatureTier(st).asset;
  const asked = state.namePromptedForms || [];
  if (!asked.includes(key)) state = await window.jardim.state.patch({ namePromptedForms: [...asked, key] });
  openNamingModal(st);
}

// Momento de dar nome (estilo Pokémon): mostra a forma nova e pede um nome, que fica salvo por forma.
function openNamingModal(st) {
  const tier = _creatureTier(st);
  const isEgg = !!tier.noFace;
  const prompt = isEgg ? 'Oi! Cheguei 🥚 Que nome você me dá?' : 'Evoluí! Como você quer me chamar agora?';
  const html = `
    <div class="naming">
      <div class="naming-art">${_creatureSVG(st, { mood: 'radiante' })}</div>
      <div class="naming-prompt">${escapeHtml(prompt)}</div>
      <input id="nameInput" class="naming-input" type="text" maxlength="24" placeholder="Um nome pra mim…" autocomplete="off">
      <div class="naming-actions">
        <button class="b solid" id="nameSave" type="button">É esse!</button>
        <button class="b ghost" id="nameSkip" type="button">Depois</button>
      </div>
    </div>`;
  const content = openModal(html, '✨ Nova forma', { modalKey: 'naming' });
  if (!content) return;
  const input = content.querySelector('#nameInput');
  setTimeout(() => { try { input?.focus(); } catch (e) {} }, 60);
  const save = async () => {
    const v = (input?.value || '').trim();
    closeModal();
    if (v) {
      state = await window.jardim.state.patch({ creatureNames: { ...(state.creatureNames || {}), [tier.asset]: v } });
      await refreshAll();
    }
  };
  content.querySelector('#nameSave')?.addEventListener('click', save);
  content.querySelector('#nameSkip')?.addEventListener('click', () => closeModal());
  input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
}

// Ao abrir: se a FORMA atual (ovo, ou a forma que ela já está) ainda não tem nome e nunca foi
// oferecida, pede uma vez. Cobre usuária nova (ovo) e a Pri (que já está na forma 1).
function maybePromptCurrentForm() {
  try {
    const st = levelInfo(state.xp).idx;
    if (_creatureTier(st).noFace) return; // ovo não pede nome
    if (creatureName(st)) return;
    if ((state.namePromptedForms || []).includes(_creatureTier(st).asset)) return;
    setTimeout(() => promptNameOnce(st), 1200);
  } catch (e) {}
}

// Penalidade: tira XP (cap em 0) e mostra float vermelho '−N xp'.
async function penalize(amount, srcEl) {
  if (!amount || amount <= 0) return;
  const cur = state.xp ?? 0;
  const newXp = Math.max(0, cur - amount);
  state = await window.jardim.state.patch({ xp: newXp });
  renderHeader(state);
  renderPlant(state);
  if (srcEl) floatPenalty(srcEl, amount);
}
function floatPenalty(srcEl, amount) {
  const f = document.createElement('div');
  f.className = 'xp-float xp-penalty';
  f.textContent = '−' + amount;
  const r = srcEl ? srcEl.getBoundingClientRect() : { left: window.innerWidth/2, top: window.innerHeight/2, width: 0 };
  f.style.left = (r.left + (r.width || 0) / 2 - 18) + 'px';
  f.style.top = (r.top - 8) + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1500);
}

/* ---------- MOBI · 6 anti-desk steps (SVG stick figures inline) ---------- */
const MOBI_SVG_ATTRS = 'viewBox="0 0 160 120" preserveAspectRatio="xMidYMid meet"';
const MOBI_BODY_ATTRS = 'stroke="#69845f" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"';
const MOBI_PROP_ATTRS = 'stroke="#c9a36a" stroke-width="1.6" fill="none" opacity="0.55" stroke-linecap="round"';
const MOBI_ARROW_ATTRS = 'stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-dasharray="3,2"';

const MOBI_STEPS = [
  {
    name: 'Pescoço lateral',
    desc: 'Orelha pro ombro · alongamento suave do lado do pescoço. 30s cada lado.',
    hold: 30, sides: 2,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="20" y1="112" x2="140" y2="112" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="86" cy="24" r="9"/>
        <line x1="80" y1="35" x2="80" y2="70"/>
        <line x1="80" y1="40" x2="65" y2="62"/>
        <line x1="65" y1="62" x2="60" y2="76"/>
        <line x1="80" y1="40" x2="100" y2="32"/>
        <line x1="100" y1="32" x2="92" y2="20"/>
        <line x1="80" y1="70" x2="70" y2="110"/>
        <line x1="80" y1="70" x2="92" y2="110"/>
      </g>
      <path d="M 108 18 Q 122 14 124 26" ${MOBI_ARROW_ATTRS}/>
      <path d="M 124 26 L 120 22 M 124 26 L 119 28" stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    name: 'Rotação de ombros',
    desc: '10 círculos lentos pra trás, depois 10 pra frente. Sente a omoplata se mexer.',
    hold: 30, sides: 1,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="20" y1="112" x2="140" y2="112" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="80" cy="22" r="9"/>
        <line x1="80" y1="33" x2="80" y2="70"/>
        <line x1="80" y1="38" x2="65" y2="62"/>
        <line x1="65" y1="62" x2="62" y2="78"/>
        <line x1="80" y1="38" x2="95" y2="62"/>
        <line x1="95" y1="62" x2="98" y2="78"/>
        <line x1="80" y1="70" x2="70" y2="110"/>
        <line x1="80" y1="70" x2="92" y2="110"/>
      </g>
      <g ${MOBI_ARROW_ATTRS}>
        <path d="M 60 30 A 14 14 0 1 1 64 50"/>
        <path d="M 100 30 A 14 14 0 1 0 96 50"/>
      </g>
      <g stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round">
        <path d="M 64 50 L 60 46 M 64 50 L 68 47"/>
        <path d="M 96 50 L 92 47 M 96 50 L 100 46"/>
      </g>
    </svg>`
  },
  {
    name: 'Gato-vaca',
    desc: 'Na cadeira: arredonda as costas inspirando, abre o peito expirando. 8 ciclos.',
    hold: 45, sides: 1,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="15" y1="108" x2="145" y2="108" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="35" cy="62" r="9"/>
        <path d="M 44 65 Q 75 35 110 65"/>
        <line x1="42" y1="63" x2="42" y2="105"/>
        <line x1="48" y1="66" x2="48" y2="105"/>
        <line x1="108" y1="65" x2="118" y2="85"/>
        <line x1="118" y1="85" x2="130" y2="105"/>
        <line x1="114" y1="68" x2="124" y2="88"/>
        <line x1="124" y1="88" x2="135" y2="105"/>
      </g>
      <g stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round">
        <path d="M 77 22 L 77 18 M 77 18 L 74 22 M 77 18 L 80 22"/>
        <path d="M 77 42 L 77 46 M 77 46 L 74 42 M 77 46 L 80 42"/>
      </g>
    </svg>`
  },
  {
    name: 'Dobra sentada',
    desc: 'Pés no chão, peito desce devagar em direção às pernas. Solta o pescoço e os braços.',
    hold: 45, sides: 1,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="15" y1="112" x2="145" y2="112" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_PROP_ATTRS}>
        <line x1="90" y1="75" x2="125" y2="75"/>
        <line x1="125" y1="75" x2="125" y2="108"/>
        <line x1="90" y1="75" x2="90" y2="108"/>
        <line x1="125" y1="75" x2="135" y2="45"/>
      </g>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="55" cy="86" r="8"/>
        <path d="M 55 94 Q 78 84 108 73"/>
        <line x1="60" y1="92" x2="100" y2="68"/>
        <line x1="100" y1="68" x2="115" y2="56"/>
        <line x1="108" y1="73" x2="115" y2="98"/>
        <line x1="115" y1="98" x2="120" y2="112"/>
      </g>
      <path d="M 55 70 L 55 80" ${MOBI_ARROW_ATTRS}/>
      <path d="M 55 80 L 52 76 M 55 80 L 58 76" stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    name: 'Hip flexor sentado',
    desc: 'Tornozelo direito sobre joelho esquerdo (4 invertido). Peito desce devagar. 30s cada perna.',
    hold: 30, sides: 2,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="15" y1="112" x2="145" y2="112" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_PROP_ATTRS}>
        <line x1="55" y1="72" x2="105" y2="72"/>
        <line x1="55" y1="72" x2="55" y2="108"/>
        <line x1="105" y1="72" x2="105" y2="108"/>
        <line x1="55" y1="72" x2="48" y2="40"/>
      </g>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="78" cy="22" r="9"/>
        <line x1="78" y1="32" x2="78" y2="68"/>
        <line x1="78" y1="38" x2="62" y2="60"/>
        <line x1="62" y1="60" x2="58" y2="72"/>
        <line x1="78" y1="38" x2="94" y2="60"/>
        <line x1="94" y1="60" x2="98" y2="72"/>
        <line x1="78" y1="68" x2="70" y2="92"/>
        <line x1="70" y1="92" x2="70" y2="110"/>
        <line x1="78" y1="68" x2="105" y2="80"/>
        <line x1="105" y1="80" x2="58" y2="95"/>
      </g>
    </svg>`
  },
  {
    name: 'Twist espinhal',
    desc: 'Gira o tronco pra um lado, mão no encosto da cadeira. Olha por cima do ombro. 30s cada.',
    hold: 30, sides: 2,
    svg: `<svg ${MOBI_SVG_ATTRS}>
      <line x1="15" y1="112" x2="145" y2="112" ${MOBI_PROP_ATTRS}/>
      <g ${MOBI_PROP_ATTRS}>
        <line x1="55" y1="72" x2="105" y2="72"/>
        <line x1="55" y1="72" x2="55" y2="108"/>
        <line x1="105" y1="72" x2="105" y2="108"/>
        <line x1="105" y1="72" x2="115" y2="42"/>
      </g>
      <g ${MOBI_BODY_ATTRS}>
        <circle cx="92" cy="22" r="9"/>
        <line x1="86" y1="32" x2="80" y2="68"/>
        <line x1="85" y1="36" x2="110" y2="48"/>
        <line x1="110" y1="48" x2="118" y2="42"/>
        <line x1="85" y1="36" x2="65" y2="56"/>
        <line x1="65" y1="56" x2="92" y2="68"/>
        <line x1="80" y1="68" x2="70" y2="92"/>
        <line x1="70" y1="92" x2="70" y2="110"/>
        <line x1="80" y1="68" x2="92" y2="92"/>
        <line x1="92" y1="92" x2="92" y2="110"/>
      </g>
      <path d="M 70 16 Q 90 8 110 18" ${MOBI_ARROW_ATTRS}/>
      <path d="M 110 18 L 105 14 M 110 18 L 105 22" stroke="#bd933e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </svg>`
  }
];

// V7.3 + V7.9 · Sistema de rotinas customizadas
// Cada exercício padrão tem id 'def-N'. Custom: 'cus-xxxx'.
// V7.9 · overrides[def-N] = { name?, desc?, hold?, sides?, photo? } sobrescreve campos do padrão.
function getAllExercises() {
  const overrides = state.mobiCustom?.overrides || {};
  const defs = MOBI_STEPS.map((s, i) => {
    const id = 'def-' + i;
    const ov = overrides[id] || {};
    return { ...s, ...ov, id, isDefault: true };
  });
  const customs = (state.mobiCustom?.exercises || []);
  return [...defs, ...customs];
}
function getAllRoutines() {
  const defaultRoutine = {
    id: 'default',
    name: 'Padrão · 8 exercícios',
    exerciseIds: MOBI_STEPS.map((_, i) => 'def-' + i),
    isDefault: true
  };
  return [defaultRoutine, ...(state.mobiCustom?.routines || [])];
}
function getSelectedRoutine() {
  const id = state.mobiCustom?.selectedRoutineId || 'default';
  return getAllRoutines().find(r => r.id === id) || getAllRoutines()[0];
}
function getRoutineSteps(routine) {
  const all = getAllExercises();
  return routine.exerciseIds.map(id => all.find(e => e.id === id)).filter(Boolean);
}

function openMobi() {
  // V7.3: setup primeiro (Lucas pediu rotinas + exercícios customizados)
  openMobiSetup();
}

function _mobiTotalMins(steps) {
  return Math.ceil(steps.reduce((acc, s) => acc + (s.hold || 30) * (s.sides || 1), 0) / 60);
}

function openMobiSetup() {
  const routine = getSelectedRoutine();
  const steps = getRoutineSteps(routine);
  const totalMins = _mobiTotalMins(steps);
  const routines = getAllRoutines();
  const customs = state.mobiCustom?.exercises || [];

  const routineOptions = routines.map(r => `<option value="${r.id}" ${r.id === routine.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('');
  const exerciseRows = steps.map((s, i) => `<li>${i+1}. ${escapeHtml(s.name)}${s.sides === 2 ? ' (2 lados)' : ''}</li>`).join('');

  const html = `
    <div class="mobi-setup">
      <div class="mobi-setup-row">
        <label class="mobi-setup-label">Rotina:</label>
        <select id="msRoutine">${routineOptions}</select>
        <button class="mobi-icon-btn" id="msEditRoutine" type="button" title="${routine.id === 'default' ? 'Clonar e editar' : 'Editar rotina'}">✏️</button>
        ${routine.id !== 'default' ? `<button class="mobi-icon-btn" id="msDelRoutine" type="button" title="Apagar rotina">🗑</button>` : ''}
      </div>
      <div class="mobi-setup-summary">
        <strong>${steps.length} exercícios</strong> · ~${totalMins} min total
      </div>
      <ul class="mobi-setup-list">${exerciseRows}</ul>
      <div class="mobi-setup-actions">
        <button class="b solid" id="msStart" type="button">▶ Começar rotina</button>
      </div>
      <div class="mobi-setup-divider"></div>
      <div class="mobi-setup-manage">
        <button class="b ghost" id="msNewEx" type="button">+ Novo exercício</button>
        <button class="b ghost" id="msNewRoutine" type="button">+ Nova rotina</button>
        <button class="b ghost" id="msMyExs" type="button">📋 Todos exercícios</button>
      </div>
    </div>
  `;
  const content = openModal(html, '🤸 Mobilidade · ' + escapeHtml(routine.name), { modalKey: 'mobi-setup' });

  content.querySelector('#msRoutine').addEventListener('change', async (e) => {
    state = await window.jardim.state.patch({
      mobiCustom: { ...state.mobiCustom, selectedRoutineId: e.target.value }
    });
    closeModal();
    setTimeout(openMobiSetup, 100);
  });
  content.querySelector('#msStart').addEventListener('click', () => {
    if (steps.length === 0) { alert('Adiciona pelo menos 1 exercício pra começar.'); return; }
    closeModal();
    startMobiRunner(steps);
  });
  content.querySelector('#msNewEx')?.addEventListener('click', () => openMobiNewExercise());
  content.querySelector('#msNewRoutine')?.addEventListener('click', () => openMobiNewRoutine());
  content.querySelector('#msMyExs')?.addEventListener('click', () => openMobiMyExercises());
  content.querySelector('#msEditRoutine')?.addEventListener('click', () => {
    if (routine.id === 'default') {
      // V7.9 · Clona a default pra custom editável
      const clone = {
        id: 'cus-' + Math.random().toString(36).slice(2,8),
        name: routine.name + ' (cópia)',
        exerciseIds: [...routine.exerciseIds],
        custom: true
      };
      openMobiNewRoutine(clone);
    } else {
      openMobiNewRoutine(routine);
    }
  });
  content.querySelector('#msDelRoutine')?.addEventListener('click', async () => {
    if (!confirm(`Apagar a rotina "${routine.name}"?`)) return;
    const filtered = (state.mobiCustom?.routines || []).filter(r => r.id !== routine.id);
    state = await window.jardim.state.patch({
      mobiCustom: { ...state.mobiCustom, routines: filtered, selectedRoutineId: 'default' }
    });
    closeModal();
    setTimeout(openMobiSetup, 100);
  });
}

function openMobiNewExercise(editing) {
  const ex = editing || { name: '', desc: '', hold: 30, sides: 1, photo: null };
  let photoData = ex.photo || null;
  const isEditingDefault = editing && editing.isDefault;
  const html = `
    <div class="mobi-form">
      ${isEditingDefault ? '<div class="mobi-edit-notice">📝 Editando exercício padrão · alterações ficam salvas no seu perfil</div>' : ''}
      <label>Nome do exercício
        <input id="mfName" type="text" maxlength="60" value="${escapeHtml(ex.name)}" placeholder="ex: Alongamento de quadril">
      </label>
      <label>Descrição (opcional)
        <textarea id="mfDesc" maxlength="200" rows="2" placeholder="ex: deitado, joelho ao peito · 30s cada lado">${escapeHtml(ex.desc || '')}</textarea>
      </label>
      <div class="mobi-form-row">
        <label>Duração (segundos)
          <input id="mfHold" type="number" min="5" max="300" value="${ex.hold}">
        </label>
        <label>Lados
          <select id="mfSides">
            <option value="1" ${ex.sides === 1 ? 'selected' : ''}>1 (sem trocar)</option>
            <option value="2" ${ex.sides === 2 ? 'selected' : ''}>2 (dois lados)</option>
          </select>
        </label>
      </div>
      <label>Foto (opcional)
        <input id="mfPhoto" type="file" accept="image/*" style="margin-top:6px">
        <div id="mfPhotoPreview" class="mobi-photo-preview"></div>
      </label>
      <div class="mobi-form-actions">
        <button class="b ghost" id="mfCancel" type="button">Cancelar</button>
        ${isEditingDefault ? '<button class="b ghost" id="mfReset" type="button">Restaurar padrão</button>' : ''}
        <button class="b solid" id="mfSave" type="button">${editing ? 'Salvar' : 'Criar'}</button>
      </div>
    </div>
  `;
  const content = openModal(html, editing ? '✏️ Editar exercício' : '+ Novo exercício', { modalKey: 'mobi-new-ex' });
  const previewEl = content.querySelector('#mfPhotoPreview');
  function renderPreview() {
    previewEl.innerHTML = photoData
      ? `<img src="${photoData}" alt="preview"><button type="button" class="mobi-photo-remove" id="mfPhotoRm">× Remover</button>`
      : '';
    const rmBtn = previewEl.querySelector('#mfPhotoRm');
    if (rmBtn) rmBtn.addEventListener('click', () => { photoData = null; renderPreview(); });
  }
  renderPreview();
  content.querySelector('#mfPhoto').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.naturalWidth, h = img.naturalHeight;
      const max = 800;
      if (w > max || h > max) {
        const ratio = Math.min(max/w, max/h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      photoData = canvas.toDataURL('image/jpeg', 0.75);
      URL.revokeObjectURL(img.src);
      renderPreview();
    };
    img.src = URL.createObjectURL(file);
  });
  content.querySelector('#mfCancel').addEventListener('click', () => { closeModal(); setTimeout(openMobiSetup, 100); });
  content.querySelector('#mfReset')?.addEventListener('click', async () => {
    if (!confirm('Restaurar este exercício pro padrão original? (apaga suas mudanças)')) return;
    const overrides = { ...(state.mobiCustom?.overrides || {}) };
    delete overrides[editing.id];
    state = await window.jardim.state.patch({
      mobiCustom: { ...state.mobiCustom, overrides }
    });
    closeModal();
    setTimeout(openMobiSetup, 100);
  });
  content.querySelector('#mfSave').addEventListener('click', async () => {
    const name = content.querySelector('#mfName').value.trim();
    if (!name) { alert('Nome obrigatório'); return; }
    const data = {
      name,
      desc: content.querySelector('#mfDesc').value.trim(),
      hold: Math.max(5, Math.min(300, +content.querySelector('#mfHold').value || 30)),
      sides: +content.querySelector('#mfSides').value || 1,
      photo: photoData || null
    };
    if (isEditingDefault) {
      // Override de exercício padrão
      const overrides = { ...(state.mobiCustom?.overrides || {}), [editing.id]: data };
      state = await window.jardim.state.patch({
        mobiCustom: { ...state.mobiCustom, overrides }
      });
    } else {
      // Custom (novo ou edição de custom)
      const newEx = {
        ...data,
        id: editing ? editing.id : 'cus-' + Math.random().toString(36).slice(2,8),
        svg: editing?.svg || ''
      };
      const exs = (state.mobiCustom?.exercises || []).filter(e => e.id !== newEx.id);
      exs.push(newEx);
      state = await window.jardim.state.patch({
        mobiCustom: { ...state.mobiCustom, exercises: exs }
      });
    }
    closeModal();
    setTimeout(openMobiSetup, 100);
  });
}

function openMobiMyExercises() {
  // V7.9 · Lista TODOS (padrões + customs) · padrão pode editar, custom edit+del
  const all = getAllExercises();
  const overrides = state.mobiCustom?.overrides || {};
  const rows = all.map(ex => {
    const hasOverride = ex.isDefault && overrides[ex.id];
    const meta = `${ex.hold}s · ${ex.sides === 2 ? '2 lados' : '1 lado'}${ex.desc ? ' · ' + escapeHtml(ex.desc).slice(0, 40) : ''}`;
    const badge = ex.isDefault
      ? (hasOverride ? '<span class="mobi-ex-badge edited">editado</span>' : '<span class="mobi-ex-badge default">padrão</span>')
      : '<span class="mobi-ex-badge custom">seu</span>';
    return `
      <div class="mobi-ex-row">
        ${ex.photo ? `<img class="mobi-ex-thumb" src="${ex.photo}" alt="">` : ''}
        <div class="mobi-ex-info">
          <div class="mobi-ex-name">${escapeHtml(ex.name)} ${badge}</div>
          <div class="mobi-ex-meta">${meta}</div>
        </div>
        <button class="mobi-icon-btn" data-edit="${ex.id}" type="button" title="Editar">✏️</button>
        ${!ex.isDefault ? `<button class="mobi-icon-btn" data-del="${ex.id}" type="button" title="Apagar">🗑</button>` : ''}
      </div>
    `;
  }).join('');
  const html = `
    <div class="mobi-mng">
      <div class="mobi-mng-list">${rows}</div>
      <div class="mobi-form-actions">
        <button class="b ghost" id="mmBack" type="button">← Voltar</button>
      </div>
    </div>
  `;
  const content = openModal(html, '📋 Todos os exercícios', { modalKey: 'mobi-my-exs' });
  content.querySelector('#mmBack').addEventListener('click', () => { closeModal(); setTimeout(openMobiSetup, 100); });
  content.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', e => {
    const ex = all.find(x => x.id === e.currentTarget.dataset.edit);
    if (ex) openMobiNewExercise(ex);
  }));
  content.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async e => {
    const id = e.currentTarget.dataset.del;
    if (!confirm('Apagar este exercício?')) return;
    const exs = (state.mobiCustom?.exercises || []).filter(x => x.id !== id);
    const routines = (state.mobiCustom?.routines || []).map(r => ({ ...r, exerciseIds: r.exerciseIds.filter(eid => eid !== id) }));
    state = await window.jardim.state.patch({
      mobiCustom: { ...state.mobiCustom, exercises: exs, routines }
    });
    closeModal();
    setTimeout(openMobiMyExercises, 100);
  }));
}

function openMobiNewRoutine(editing) {
  const all = getAllExercises();
  const initial = editing ? { ...editing } : { id: 'cus-' + Math.random().toString(36).slice(2,8), name: '', exerciseIds: [] };
  let selected = [...initial.exerciseIds];

  function rebuild() {
    const availableRows = all.filter(e => !selected.includes(e.id)).map(e => `
      <button class="mobi-pick" data-add="${e.id}" type="button">+ ${escapeHtml(e.name)}</button>
    `).join('');
    const selectedRows = selected.map((eid, i) => {
      const e = all.find(x => x.id === eid);
      if (!e) return '';
      return `
        <div class="mobi-routine-step">
          <span class="mobi-routine-num">${i+1}.</span>
          <span class="mobi-routine-name">${escapeHtml(e.name)}</span>
          ${i > 0 ? `<button class="mobi-icon-btn" data-up="${eid}" type="button" title="Subir">↑</button>` : ''}
          ${i < selected.length - 1 ? `<button class="mobi-icon-btn" data-down="${eid}" type="button" title="Descer">↓</button>` : ''}
          <button class="mobi-icon-btn" data-rm="${eid}" type="button" title="Remover">×</button>
        </div>
      `;
    }).join('');
    const content = $('scrimPanel').querySelector('.scrim-content');
    if (!content) return;
    const slot = content.querySelector('#routineBody');
    if (slot) slot.innerHTML = `
      <label>Nome da rotina
        <input id="mrName" type="text" maxlength="60" value="${escapeHtml(initial.name)}" placeholder="ex: Pescoço + ombro">
      </label>
      <div class="mobi-routine-section">
        <div class="cy-label">Exercícios da rotina (${selected.length}):</div>
        <div class="mobi-routine-steps">${selectedRows || '<div class="mobi-empty-small">Nenhum exercício adicionado ainda</div>'}</div>
      </div>
      <div class="mobi-routine-section">
        <div class="cy-label">Adicionar:</div>
        <div class="mobi-pick-grid">${availableRows || '<div class="mobi-empty-small">Todos os exercícios já estão na rotina</div>'}</div>
      </div>
    `;
    // Preserva nome ao redesenhar
    const nameInput = slot.querySelector('#mrName');
    if (nameInput) nameInput.addEventListener('input', e => { initial.name = e.target.value; });
    slot.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', e => { selected.push(e.currentTarget.dataset.add); rebuild(); }));
    slot.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', e => { selected = selected.filter(x => x !== e.currentTarget.dataset.rm); rebuild(); }));
    slot.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', e => {
      const id = e.currentTarget.dataset.up;
      const i = selected.indexOf(id);
      if (i > 0) { [selected[i-1], selected[i]] = [selected[i], selected[i-1]]; rebuild(); }
    }));
    slot.querySelectorAll('[data-down]').forEach(b => b.addEventListener('click', e => {
      const id = e.currentTarget.dataset.down;
      const i = selected.indexOf(id);
      if (i >= 0 && i < selected.length - 1) { [selected[i+1], selected[i]] = [selected[i], selected[i+1]]; rebuild(); }
    }));
  }

  const html = `
    <div class="mobi-routine-form">
      <div id="routineBody"></div>
      <div class="mobi-form-actions">
        <button class="b ghost" id="mrCancel" type="button">Cancelar</button>
        <button class="b solid" id="mrSave" type="button">${editing ? 'Salvar rotina' : 'Criar rotina'}</button>
      </div>
    </div>
  `;
  const content = openModal(html, editing ? '✏️ Editar rotina' : '+ Nova rotina', { modalKey: 'mobi-new-routine' });
  rebuild();
  content.querySelector('#mrCancel').addEventListener('click', () => { closeModal(); setTimeout(openMobiSetup, 100); });
  content.querySelector('#mrSave').addEventListener('click', async () => {
    const name = (initial.name || '').trim();
    if (!name) { alert('Nome obrigatório'); return; }
    if (selected.length === 0) { alert('Adiciona pelo menos 1 exercício'); return; }
    const newRoutine = { id: initial.id, name, exerciseIds: selected, custom: true };
    const routines = (state.mobiCustom?.routines || []).filter(r => r.id !== newRoutine.id);
    routines.push(newRoutine);
    state = await window.jardim.state.patch({
      mobiCustom: { ...state.mobiCustom, routines, selectedRoutineId: newRoutine.id }
    });
    closeModal();
    setTimeout(openMobiSetup, 100);
  });
}

function startMobiRunner(steps) {
  let stepIdx = 0;
  let sideIdx = 0;
  let secsLeft = steps[0].hold;
  let running = true;
  const totalMins = _mobiTotalMins(steps);

  const content = openModal(`
    <div class="mobi-step">
      <div class="mobi-step-num"><span id="mNum">1</span>/${steps.length}</div>
      <div class="mobi-illust" id="mIllust"></div>
      <div class="mobi-step-name" id="mName"></div>
      <div class="mobi-step-desc" id="mDesc"></div>
      <div class="mobi-timer" id="mTimer">00:30</div>
      <div class="mobi-progress" id="mDots"></div>
      <div class="mobi-actions">
        <button class="b ghost" id="mSkip" type="button">Pular →</button>
        <button class="b solid" id="mPause" type="button">Pausar</button>
      </div>
    </div>
  `, '🤸 Mobilidade · ~' + totalMins + 'min');

  function render() {
    const s = steps[stepIdx];
    content.querySelector('#mNum').textContent = stepIdx + 1;
    const slot = content.querySelector('#mIllust');
    slot.innerHTML = '';
    // V7.9 · Photo customizada tem prioridade (override de padrão ou foto de custom)
    const defIdx = s.isDefault && s.id ? +s.id.replace('def-', '') : -1;
    if (s.photo) {
      const img = document.createElement('img');
      img.className = 'mobi-photo';
      img.alt = s.name;
      img.src = s.photo;
      slot.appendChild(img);
    } else if (defIdx >= 0) {
      const tryExts = ['jpg','jpeg','png','webp'];
      let extIdx = 0;
      const img = document.createElement('img');
      img.className = 'mobi-photo';
      img.alt = s.name;
      img.onerror = () => {
        extIdx++;
        if (extIdx < tryExts.length) img.src = `../build/mobi/${defIdx+1}.${tryExts[extIdx]}`;
        else { slot.innerHTML = s.svg || ''; }
      };
      img.src = `../build/mobi/${defIdx+1}.${tryExts[0]}`;
      slot.appendChild(img);
    } else if (s.svg) {
      slot.innerHTML = s.svg;
    } else {
      slot.innerHTML = '<div class="mobi-no-img">🤸</div>';
    }
    content.querySelector('#mName').textContent = s.sides > 1
      ? `${s.name} (${sideIdx === 0 ? 'lado 1' : 'lado 2'})`
      : s.name;
    content.querySelector('#mDesc').textContent = s.desc || '';
    content.querySelector('#mTimer').textContent = '00:' + String(secsLeft).padStart(2, '0');
    const dots = content.querySelector('#mDots');
    dots.innerHTML = steps.map((_, i) =>
      `<div class="mobi-dot ${i < stepIdx ? 'done' : i === stepIdx ? 'cur' : ''}"></div>`
    ).join('');
  }
  render();

  function nextStep() {
    const s = steps[stepIdx];
    if (s.sides > 1 && sideIdx === 0) {
      sideIdx = 1;
      secsLeft = s.hold;
    } else {
      stepIdx++;
      sideIdx = 0;
      if (stepIdx >= steps.length) {
        running = false;
        clearInterval(activeTimer);
        activeTimer = null;
        finishMobi();
        return;
      }
      secsLeft = steps[stepIdx].hold;
    }
    render();
  }

  activeTimer = setInterval(() => {
    if (!running) return;
    secsLeft--;
    if (secsLeft <= 0) nextStep();
    else content.querySelector('#mTimer').textContent = '00:' + String(secsLeft).padStart(2, '0');
  }, 1000);

  content.querySelector('#mSkip').addEventListener('click', nextStep);
  content.querySelector('#mPause').addEventListener('click', (e) => {
    running = !running;
    e.currentTarget.textContent = running ? 'Pausar' : 'Continuar';
  });

  async function finishMobi() {
    content.innerHTML = `
      <div class="pilula">
        <div class="pilula-icon">🌿</div>
        <div class="pilula-title">Corpo agradecido</div>
        <div class="pilula-body">Rotina concluída · +50 xp pro seu cuidado</div>
        <div class="pilula-actions">
          <button class="b solid" id="mFinishOk" type="button">Obrigada</button>
        </div>
      </div>
    `;
    const btn = content.querySelector('#mFinishOk');
    await awardHabit('mobi', btn);
    // Hooks gamificação — incluindo tracking de semana ISO pra s-sete-estrelas
    const today = dayKey();
    const mobiDaysLog = { ...(state.stats?.mobiDaysLog || {}) };
    mobiDaysLog[today] = true;
    // Conta dias distintos com mobi nos últimos 7 dias (semana corrente)
    let weekCount = 0;
    for (let i = 0; i < 7; i++) {
      if (mobiDaysLog[dayKeyOffset(-i)]) weekCount++;
    }
    state = await window.jardim.state.patch({
      stats: {
        ...state.stats,
        mobiSessions: (state.stats?.mobiSessions || 0) + 1,
        mobiDaysLog,
        mobiWeek7: weekCount >= 7 ? (state.stats?.mobiWeek7 || 0) + 1 : (state.stats?.mobiWeek7 || 0)
      }
    });
    await bumpPlantVit('mobi', 15, btn);
    await recordActionDay();
    celebrateCare('play'); // mexeu o corpo → o morcego brinca (pirueta no ar)
    playCreatureSound('talk');
    await checkAchievements('mobi');
    btn.addEventListener('click', closeModal);
  }
}

/* ---------- ATENÇÃO · 20-20-20 + respiração coral ---------- */
function openAtencao() {
  const content = openModal(`
    <div class="atencao-modes">
      <button class="atencao-mode" data-mode="2020" type="button">
        <div class="atencao-mode-emoji">👀</div>
        <div class="atencao-mode-body">
          <div class="atencao-mode-title">20-20-20 · olhos</div>
          <div class="atencao-mode-sub">20 segundos olhando longe · descansa a vista.</div>
        </div>
      </button>
      <button class="atencao-mode" data-mode="breath" type="button">
        <div class="atencao-mode-emoji">🎵</div>
        <div class="atencao-mode-body">
          <div class="atencao-mode-title">Respiração coral</div>
          <div class="atencao-mode-sub">4-4-4-4 · diafragmática · 4 ciclos · ~1 min</div>
        </div>
      </button>
    </div>
  `, '🧘 Atenção · pausa pra ti');

  content.querySelectorAll('.atencao-mode').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const mode = e.currentTarget.dataset.mode;
      if (mode === '2020') run2020(content);
      else if (mode === 'breath') runBreath(content);
    });
  });
}

function run2020(content) {
  let secs = 20;
  content.innerHTML = `
    <div class="atencao-runner">
      <div class="atencao-text">Olha pra algo a uns 6 metros de distância · uma janela, parede longe · suaviza o foco · respira</div>
      <div class="mobi-timer" id="aTimer">00:20</div>
    </div>
  `;
  activeTimer = setInterval(async () => {
    secs--;
    if (secs <= 0) {
      clearInterval(activeTimer);
      activeTimer = null;
      content.innerHTML = `
        <div class="pilula">
          <div class="pilula-icon">👁️</div>
          <div class="pilula-title">Olhos descansados</div>
          <div class="pilula-body">+20 xp · volta pro teu fluxo com calma.</div>
          <div class="pilula-actions"><button class="b solid" id="aFinish" type="button">Obrigada</button></div>
        </div>
      `;
      const btn = content.querySelector('#aFinish');
      await awardHabit('atencao', btn);
      btn.addEventListener('click', closeModal);
    } else {
      const t = content.querySelector('#aTimer');
      if (t) t.textContent = '00:' + String(secs).padStart(2, '0');
    }
  }, 1000);
}

function runBreath(content) {
  const phases = [
    { name: 'Inspira', cls: 'in',         secs: 4 },
    { name: 'Segura',  cls: 'hold-full',  secs: 4 },
    { name: 'Expira',  cls: 'out',        secs: 4 },
    { name: 'Pausa',   cls: 'hold-empty', secs: 4 }
  ];
  const cycles = 4;
  let cycle = 0, phaseIdx = 0, secsInPhase = phases[0].secs;

  content.innerHTML = `
    <div class="atencao-runner">
      <div class="atencao-text">A mesma respiração do canto · diafragma abre, ombros caem</div>
      <div class="breath-ring hold-empty" id="bRing">Prepara</div>
      <div class="breath-cycle-info" id="bInfo">Ciclo 1 de ${cycles}</div>
    </div>
  `;
  const ring = content.querySelector('#bRing');
  const info = content.querySelector('#bInfo');

  function applyPhase() {
    const p = phases[phaseIdx];
    ring.className = 'breath-ring ' + p.cls;
    ring.textContent = p.name;
  }
  // garante primeiro paint em hold-empty (scale .85) antes da fase "in" animar
  requestAnimationFrame(() => requestAnimationFrame(applyPhase));

  activeTimer = setInterval(async () => {
    secsInPhase--;
    if (secsInPhase <= 0) {
      phaseIdx++;
      if (phaseIdx >= phases.length) {
        phaseIdx = 0;
        cycle++;
        if (cycle >= cycles) {
          clearInterval(activeTimer);
          activeTimer = null;
          content.innerHTML = `
            <div class="pilula">
              <div class="pilula-icon">🎶</div>
              <div class="pilula-title">Respiração ancorada</div>
              <div class="pilula-body">+30 xp · presença renovada.</div>
              <div class="pilula-actions"><button class="b solid" id="bFinish" type="button">Obrigada</button></div>
            </div>
          `;
          const btn = content.querySelector('#bFinish');
          await awardHabit('atencao', btn);
          btn.addEventListener('click', closeModal);
          return;
        }
        info.textContent = `Ciclo ${cycle + 1} de ${cycles}`;
      }
      secsInPhase = phases[phaseIdx].secs;
      applyPhase();
    }
  }, 1000);
}

/* ---------- PRIORIDADES (port do intents · sem sync iPhone) ---------- */
function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

async function renderPrioridades() {
  const intents = state.intents || [];
  const list = $('prioritiesList');
  list.innerHTML = '';

  if (intents.length === 0) {
    list.innerHTML = '<div class="pitem-empty">Nada por aqui ainda · começa adicionando 1 abaixo.</div>';
  } else {
    intents.forEach((it, i) => {
      const div = document.createElement('div');
      div.className = 'pitem ' + (it.done ? 'done' : '');
      div.innerHTML = `
        <button class="pitem-check" data-idx="${i}" aria-label="Marcar"></button>
        <div class="pitem-text">${escapeHtml(it.text)}</div>
        <button class="pitem-del" data-del="${i}" aria-label="Remover">×</button>
      `;
      list.appendChild(div);
    });
    list.querySelectorAll('.pitem-check').forEach(b => b.addEventListener('click', e => togglePriority(+e.currentTarget.dataset.idx, e.currentTarget)));
    list.querySelectorAll('.pitem-del').forEach(b => b.addEventListener('click', e => deletePriority(+e.currentTarget.dataset.del)));
  }

  const doneCount = intents.filter(i => i.done).length;
  $('priCount').textContent = `${doneCount}/${intents.length || 0}`;

  renderPriorityHistory();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function addPriority(text) {
  text = text.trim();
  if (!text) return;
  const intents = state.intents || [];
  // Sem limite de prioridades (e sem alert() nativo, que travava a janela frameless).
  intents.push({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 5), text, done: false, createdAt: Date.now() });
  state = await window.jardim.state.patch({ intents });
  renderPrioridades();
}

async function togglePriority(idx, el) {
  const intents = [...(state.intents || [])];
  if (!intents[idx]) return;
  const wasDone = intents[idx].done;
  intents[idx].done = !wasDone;
  state = await window.jardim.state.patch({ intents });
  if (!wasDone) await awardHabit('prioridade', el);
  await renderPrioridades();
}

async function deletePriority(idx) {
  const intents = [...(state.intents || [])];
  intents.splice(idx, 1);
  state = await window.jardim.state.patch({ intents });
  renderPrioridades();
}

function renderPriorityHistory() {
  const hist = state.intentsHistory || {};
  const allDates = Object.keys(hist).sort().reverse();
  const last3 = allDates.slice(0, 3);
  const el = $('priorityHistory');
  el.classList.remove('empty');
  const total = last3.reduce((acc, d) => acc + (hist[d]?.length || 0), 0);
  const summary = allDates.length === 0
    ? 'Sem histórico ainda · concluídas migram aqui ao virar o dia.'
    : `${total} concluídas nos últimos dias`;
  el.innerHTML = `<span class="phist-summary">${summary}</span> · <a class="phist-link" id="histLink">Ver histórico</a>`;
  el.querySelector('#histLink').addEventListener('click', openHistory);
}

function openHistory() {
  let range = 7;

  function dateNDaysAgoISO(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  function rerender() {
    const hist = state.intentsHistory || {};
    const allDates = Object.keys(hist).sort().reverse();
    let dates;
    if (range === 'all') dates = allDates;
    else {
      const cutoff = dateNDaysAgoISO(range - 1);
      dates = allDates.filter(d => d >= cutoff);
    }
    const total = dates.reduce((acc, d) => acc + (hist[d]?.length || 0), 0);

    const ranges = [
      { v: 7,   label: '7 dias' },
      { v: 30,  label: '30 dias' },
      { v: 90,  label: '90 dias' },
      { v: 'all', label: 'Tudo' }
    ];
    const tabBar = ranges.map(r =>
      `<button class="hist-range ${r.v === range ? 'sel' : ''}" data-range="${r.v}" type="button">${r.label}</button>`
    ).join('');

    let body = '';
    if (dates.length === 0) {
      body = `<div class="hist-empty">Nada concluído nesse período.</div>`;
    } else {
      body = dates.map(d => {
        const items = (hist[d] || []).map(t => `<div class="hist-item">✓ ${escapeHtml(t)}</div>`).join('');
        const label = formatDayLabel(d);
        return `<div class="hist-day">
          <div class="hist-day-head"><span class="hist-day-date">${label}</span><span class="hist-day-count">${(hist[d]||[]).length}</span></div>
          ${items}
        </div>`;
      }).join('');
    }

    content.innerHTML = `
      <div class="hist-ranges">${tabBar}</div>
      <div class="hist-total">${total} concluída${total === 1 ? '' : 's'} no período</div>
      <div class="hist-list">${body}</div>
      ${allDates.length > 0 ? `<div class="cy-actions"><button class="b danger" id="histClear" type="button">Limpar todo o histórico</button></div>` : ''}
    `;

    content.querySelectorAll('[data-range]').forEach(b => {
      b.addEventListener('click', () => {
        const v = b.dataset.range;
        range = v === 'all' ? 'all' : +v;
        rerender();
      });
    });
    const clr = content.querySelector('#histClear');
    if (clr) clr.addEventListener('click', async () => {
      if (!confirm('Apagar TODO o histórico de prioridades?')) return;
      await window.jardim.data.clearHistory();
      state = await window.jardim.state.get();
      renderPrioridades();
      rerender();
    });
  }

  function formatDayLabel(iso) {
    const today = todayISO();
    if (iso === today) return 'Hoje';
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yISO = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    if (iso === yISO) return 'Ontem';
    const parts = iso.split('-');
    const dt = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
    return `${dt.getDate()} ${months[dt.getMonth()]}`;
  }

  const content = openModal('', '📚 Histórico de prioridades', { modalKey: 'history' });
  rerender();
}

async function carryForwardPriorities() {
  const todayKey = todayISO();
  const last = state.lastOpened;
  if (last === todayKey) return;

  const intents = state.intents || [];
  const done = intents.filter(i => i.done).map(i => i.text);
  const pending = intents.filter(i => !i.done);

  const intentsHistory = { ...(state.intentsHistory || {}) };
  if (done.length && last) {
    intentsHistory[last] = [...(intentsHistory[last] || []), ...done];
  }

  state = await window.jardim.state.patch({
    intents: pending,
    intentsHistory,
    lastOpened: todayKey
  });
}

/* ---------- PILULAS · 20 cards adaptados pra ela ---------- */
const PILULAS = [
  { icon: '🌫️', title: 'Dia difícil conta', body: 'Hoje pesou e mesmo assim você apareceu. Num dia ruim, aparecer já é a parte que mais conta.' },
  { icon: '🌧️', title: 'Aguentar também é fazer', body: 'Tem dia em que a tarefa é só atravessar. Atravessar cansada ainda é atravessar.' },
  { icon: '🕯️', title: 'Um dia por vez', body: 'Você não precisa dar conta da semana inteira agora — só das próximas horas.' },
  { icon: '🌘', title: 'Não é pra sempre', body: 'O que você sente hoje é real, e também é passageiro. As duas coisas cabem juntas.' },
  { icon: '🤍', title: 'Modo sobrevivência vale', body: 'Hoje deu pro básico e o básico foi suficiente. Nem todo dia é dia de florescer.' },
  { icon: '🫁', title: 'Seu corpo trabalhou', body: 'Enquanto você resolvia mil coisas, seu corpo respirou e te sustentou sem pedir nada. Ele tá do seu lado.' },
  { icon: '🦶', title: 'Onde o corpo tá', body: 'Sente os pés no chão por três segundos. Você tá aqui, e daqui dá pra começar.' },
  { icon: '🤲', title: 'Escuta antes de exigir', body: 'Antes de cobrar do seu corpo, pergunta do que ele precisa. Costuma ser algo simples: água, comida, pausa.' },
  { icon: '💤', title: 'Cansaço é recado', body: 'Corpo pesado não é fraqueza — é informação. Ele tá te contando algo que vale ouvir.' },
  { icon: '🛋️', title: 'Descanso não se merece', body: 'Você não precisa provar exaustão pra ter direito a parar. Descanso é manutenção, não prêmio.' },
  { icon: '🌙', title: 'Parar é fazer algo', body: 'Descansar não é ausência de ação — é a ação que deixa o resto ser possível depois.' },
  { icon: '☕', title: 'Pausa sem culpa', body: 'A pausa que você tenta merecer é a mesma que seu corpo já tá pedindo. Pega ela.' },
  { icon: '😴', title: 'Sono não é preguiça', body: 'Dormir cedo hoje não é desistir do dia. É cuidar de quem acorda amanhã.' },
  { icon: '🍃', title: 'Fazer nada conta', body: 'Ficar parada olhando o nada também repõe. Nem todo tempo precisa render alguma coisa.' },
  { icon: '📱', title: 'Recorte não é vida', body: 'Você compara seus bastidores com a estreia dos outros. Ninguém posta o take que deu errado.' },
  { icon: '🌾', title: 'Seu tempo é seu', body: 'O ritmo de outra pessoa não é o seu prazo. Cada história corre numa linha do tempo diferente.' },
  { icon: '🪞', title: 'Todo mundo trava', body: 'Aquela que parece ter tudo certo também tem dias de dúvida. Isso é humano, não exceção.' },
  { icon: '🌿', title: 'Comparar cansa à toa', body: 'Medir-se com os outros gasta a energia que daria pra viver a sua parte. Volta pro seu quintal.' },
  { icon: '✏️', title: 'Feito abre caminho', body: 'Uma versão imperfeita já existe; a perfeita ainda tá só na sua cabeça. O rascunho vale mais que o plano.' },
  { icon: '🎯', title: 'Bom o suficiente basta', body: 'Nem tudo pede a sua melhor versão. Escolher onde caprichar é economia de força.' },
  { icon: '🧩', title: 'Erro é dado', body: 'Ter errado te mostrou algo que o acerto esconderia. Isso é informação, não fracasso.' },
  { icon: '🪜', title: 'Progresso não é reta', body: 'Recuar um pouco faz parte de aprender. A linha que sobe também tem descidas.' },
  { icon: '🌱', title: 'Melhor que ontem', body: 'Você não precisa ser incrível — só um passo à frente de ontem. É assim que muda de verdade.' },
  { icon: '🗯️', title: 'É pensamento, não juiz', body: 'Essa voz que te corta é um pensamento — não é o veredito sobre quem você é.' },
  { icon: '🎧', title: 'Nota, não obedece', body: 'Repara na crítica passando sem entrar na discussão com ela. Pensamento não pede resposta.' },
  { icon: '🤝', title: 'Fala como pra amiga', body: 'Se uma amiga dissesse isso de si mesma, você seria tão dura? Vira essa gentileza pra você.' },
  { icon: '🌫️', title: 'Errar não te define', body: 'Fazer algo mal não te torna ruim. Uma ação é uma ação, não um retrato seu inteiro.' },
  { icon: '📻', title: 'Voz antiga repetindo', body: 'Essa crítica costuma ser um eco velho, não a sua verdade de hoje. Dá pra baixar o volume.' },
  { icon: '🧭', title: 'O que importa mesmo', body: 'Lembra de uma coisa que você valoriza e faz um gesto nessa direção hoje. Pequeno já serve.' },
  { icon: '🌟', title: 'Ação alinhada pesa mais', body: 'Um passo naquilo que te importa vale mais que dez tarefas vazias. Escolhe pelo sentido.' },
  { icon: '💌', title: 'Seus valores, seu norte', body: 'Na dúvida, pergunta o que a pessoa que você quer ser faria. A resposta costuma clarear.' },
  { icon: '🌊', title: 'Sentido acalma o medo', body: 'Fazer o que importa não tira o medo — põe ele em segundo plano. Dá pra seguir com ele junto.' },
  { icon: '👣', title: 'Passo mínimo vale', body: 'Não precisa ser o passo certo, só o próximo possível. Um metro ainda é movimento.' },
  { icon: '⏱️', title: 'Dois minutos bastam', body: 'Começa com dois minutos e deixa parar depois se quiser. Começar costuma ser a parte mais difícil.' },
  { icon: '🗳️', title: 'Cada gesto é voto', body: 'Cada vez que você faz a coisa, é um voto pra quem você quer virar. Os votos vão se somando.' },
  { icon: '🧱', title: 'Constância vence intensidade', body: 'Pouco e repetido constrói mais que muito de uma vez só. O tijolo de todo dia levanta a casa.' },
  { icon: '🎉', title: 'Comemora o pequeno', body: 'Terminou uma coisinha? Marca um consegui interno. Reconhecer o passo ajuda ele a virar hábito.' },
  { icon: '🫂', title: 'Você não tá sozinha', body: 'Neste exato momento, muita gente sente o que você sente. A dor é sua, mas não é só sua.' },
  { icon: '🕸️', title: 'Precisar é humano', body: 'Pedir ajuda não é defeito de fábrica — é como gente foi feita pra viver. Ninguém se sustenta sozinha.' },
  { icon: '🔗', title: 'Pertencer não se prova', body: 'Você não precisa render pra ter lugar entre as pessoas. Estar junto já basta.' },
  { icon: '🌍', title: 'Sentir-se fora é comum', body: 'Achar que você é a única por fora é uma das sensações mais compartilhadas que existem.' },
  { icon: '🔄', title: 'Recomeçar não zera', body: 'Voltar a tentar não apaga o que você já aprendeu. Você recomeça mais experiente, não do zero.' },
  { icon: '🌅', title: 'Meio do dia serve', body: 'Dá pra recomeçar o dia às três da tarde. Não precisa esperar amanhã pra virar a página.' },
  { icon: '🧵', title: 'Perder o fio acontece', body: 'Sumir da rotina uns dias não quebra nada — o hábito espera por você. Retomar hoje já reata o fio.' },
  { icon: '🕊️', title: 'Tentar de novo conta', body: 'Quem volta a tentar depois de escorregar não é fraca — é teimosa no que importa. Isso conta a seu favor.' },
  { icon: '🌙', title: 'Sua energia tem fases', body: 'Nem todo dia rende igual, e seu ciclo entra nisso. Trabalhar com as fases cansa menos que brigar com elas.' },
  { icon: '🌊', title: 'Hoje pede mais leveza', body: 'Se o corpo tá pedindo menos, talvez hoje seja dia de menos. Ouvir isso é sabedoria, não desculpa.' },
  { icon: '🍫', title: 'Sensível não é frágil', body: 'Estar mais à flor da pele não é defeito do dia. É o corpo noutra fase, e ela passa.' },
  { icon: '🤱', title: 'Mãe suficiente basta', body: 'Não existe mãe perfeita, e a criança não precisa de uma. Presença conta mais que perfeição.' },
  { icon: '🎈', title: 'Você também entra', body: 'Cuidar de todo mundo e esquecer de você não é amor — vira dívida. Você também precisa de cuidado.' },
  { icon: '🧺', title: 'Não dá pra tudo', body: 'Largar uma bola pra segurar as importantes não é falhar. É escolher com o que você tem hoje.' },
  { icon: '🌿', title: 'Dois minutos são seus', body: 'Fechar a porta e respirar um pouco já é cuidado de verdade. Vale pelo tanto que sobra depois.' },
  { icon: '🪞', title: 'Um dia, não tudo', body: 'Um dia em que você não gostou de você não apaga o resto. Um retrato não é o álbum inteiro.' },
  { icon: '🌾', title: 'Você é o que repete', body: 'Quem você é aparece no que você faz sempre, não no que você pensa num dia baixo. Olha os seus gestos.' },
  { icon: '💗', title: 'Gentileza também é força', body: 'Ser dura com você não te faz mais capaz — te faz mais cansada. Gentileza sustenta por mais tempo.' },
  { icon: '🧭', title: 'Seu valor não flutua', body: 'Seu valor não sobe quando você acerta nem cai quando você erra. Ele não tá amarrado no placar.' },
];

function dayKey() {
  // "Dia útil" rola às 4h da manhã. Marcar a pílula às 00:30 ainda conta como dia anterior.
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function dayKeyOffset(offset) {
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function dayKeyOf(date) {
  const d = new Date(date);
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
// v1.5 · fim de semana é descanso: não pesa em humor nem em penalidades.
function isWeekendKey(key) {
  const [y, m, d] = String(key || '').split('-').map(Number);
  if (!y) return false;
  const dow = new Date(y, m - 1, d).getDay();
  return dow === 0 || dow === 6;
}

function getPilulaPool() {
  // Defaults com IDs estáveis + custom
  const defaults = PILULAS.map((p, i) => ({ ...p, id: 'def-' + i }));
  const custom = (state?.pilulaExtras?.custom || []).map(c => ({ ...c, id: c.id || 'cus-' + Math.random().toString(36).slice(2,8) }));
  return [...defaults, ...custom];
}
function getActivePilulaPool() {
  // Se há favoritas, rota só nelas. Senão usa pool inteiro.
  const pool = getPilulaPool();
  const favs = state?.pilulaExtras?.favorites || [];
  if (favs.length > 0) {
    const favPool = pool.filter(p => favs.includes(p.id));
    if (favPool.length > 0) return favPool;
  }
  return pool;
}
function pilulaDoDiaWithPool(pool, offset = 0) {
  const epoch = new Date(2026, 0, 1).getTime();
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  d.setHours(12, 0, 0, 0);
  const days = Math.floor((d.getTime() - epoch) / 86400000);
  return pool[((days + offset) % pool.length + pool.length) % pool.length];
}
function pilulaDoDia(offset = 0) {
  return pilulaDoDiaWithPool(getActivePilulaPool(), offset);
}

function openCreatePilula() {
  const content = openModal(`
    <div class="pilula-create">
      <p style="font-size:12px;color:var(--muted);margin-bottom:10px">Crie uma pílula pessoal que vai entrar no rodízio de "carregar o dia".</p>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <input type="text" id="cpIcon" placeholder="Emoji" maxlength="3" style="width:60px;text-align:center;font-size:18px">
        <input type="text" id="cpTitle" placeholder="Título curto" maxlength="40" style="flex:1">
      </div>
      <textarea id="cpBody" placeholder="Texto que vai te lembrar do que importa..." maxlength="240" rows="3" style="width:100%"></textarea>
      <div class="mobi-actions" style="margin-top:12px">
        <button class="b solid" id="cpSave" type="button">Criar</button>
        <button class="b ghost" id="cpCancel" type="button">Cancelar</button>
      </div>
    </div>
  `, '+ Nova pílula');
  content.querySelector('#cpIcon').focus();
  content.querySelector('#cpSave').addEventListener('click', async () => {
    const icon = content.querySelector('#cpIcon').value.trim() || '🌿';
    const title = content.querySelector('#cpTitle').value.trim();
    const body = content.querySelector('#cpBody').value.trim();
    if (!title || !body) {
      alert('Precisa de título e texto.');
      return;
    }
    const id = 'cus-' + Math.random().toString(36).slice(2,8) + Date.now().toString(36).slice(-3);
    const custom = [...(state.pilulaExtras?.custom || []), { id, icon, title, body }];
    state = await window.jardim.state.patch({
      pilulaExtras: { ...state.pilulaExtras, custom }
    });
    closeModal();
    flashSaved();
    renderPlant(state); // atualiza a fala do personagem
  });
  content.querySelector('#cpCancel').addEventListener('click', closeModal);
}

function renderCarregar() {
  const card = $('carregarCard');
  if (!card) return;
  const today = dayKey();
  const taken = state.pilulaTakenDate === today;

  if (taken) {
    card.classList.add('taken');
    card.innerHTML = `
      <div class="carregar-icon">✨</div>
      <div class="carregar-taken">
        <div class="carregar-taken-title">Pílula do dia · ✓</div>
        <div class="carregar-taken-sub">Volta amanhã pra uma nova</div>
      </div>
    `;
    return;
  }

  card.classList.remove('taken');
  const offset = state.pilulaOffset || 0;
  const p = pilulaDoDia(offset);
  const favs = state.pilulaExtras?.favorites || [];
  const isFav = favs.includes(p.id);
  const isCustom = p.id?.startsWith('cus-');
  card.innerHTML = `
    <div class="carregar-head">
      <div class="carregar-icon">${p.icon}</div>
      <div class="carregar-meta">
        <div class="carregar-label">Pra carregar o dia</div>
        <div class="carregar-title">${p.title} <button class="pilula-fav-btn ${isFav ? 'fav' : ''}" id="pFav" type="button" aria-label="Favoritar">${isFav ? '★' : '☆'}</button>${isCustom ? '<button class="pilula-del-btn" id="pDel" type="button" aria-label="Apagar">🗑</button>' : ''}</div>
      </div>
    </div>
    <div class="carregar-body carregar-body-lg">${p.body}</div>
    <div class="carregar-actions carregar-actions-3">
      <button class="b solid" id="pTake" type="button">Vou levar (+10xp)</button>
      <button class="b ghost" id="pNext" type="button">Próxima</button>
      <button class="b ghost" id="pCreate" type="button">+ Criar minha</button>
    </div>
  `;

  // Favoritar
  card.querySelector('#pFav').addEventListener('click', async (e) => {
    e.stopPropagation();
    const cur = state.pilulaExtras?.favorites || [];
    const next = isFav ? cur.filter(id => id !== p.id) : [...cur, p.id];
    state = await window.jardim.state.patch({
      pilulaExtras: { ...state.pilulaExtras, favorites: next }
    });
    renderCarregar();
    renderPlant(state);
  });
  // Apagar custom (só pra customs)
  const delBtn = card.querySelector('#pDel');
  if (delBtn) delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!confirm('Apagar essa pílula? Não dá pra desfazer.')) return;
    const custom = (state.pilulaExtras?.custom || []).filter(c => c.id !== p.id);
    const favs2 = (state.pilulaExtras?.favorites || []).filter(id => id !== p.id);
    state = await window.jardim.state.patch({
      pilulaExtras: { ...state.pilulaExtras, custom, favorites: favs2 }
    });
    renderCarregar();
    renderPlant(state);
  });
  // Criar uma minha
  card.querySelector('#pCreate').addEventListener('click', openCreatePilula);
  // Mostrar todas (sai temporariamente do modo favoritas) — botão removido em V7.2 (duplicado)
  const showAllBtn = card.querySelector('#pShowAll');
  if (showAllBtn) showAllBtn.addEventListener('click', async () => {
    // toggle: limpa favoritas mostradas? Não — só skipa pra próxima pílula NÃO favoritada
    const allPool = getPilulaPool();
    const nonFav = allPool.filter(pp => !favs.includes(pp.id));
    if (nonFav.length === 0) return;
    // pega aleatória do pool não-favoritado e ajusta offset
    const target = nonFav[Math.floor(Math.random() * nonFav.length)];
    const idx = allPool.findIndex(pp => pp.id === target.id);
    // hack: temporariamente esvazia favs, calcula offset adequado, restaura
    // Mais simples: just rotaciona offset até cair em não-favorita
    let newOffset = offset;
    for (let i = 0; i < allPool.length; i++) {
      newOffset++;
      const candidate = pilulaDoDiaWithPool(allPool, newOffset);
      if (!favs.includes(candidate.id)) break;
    }
    state = await window.jardim.state.patch({ pilulaOffset: newOffset });
    renderCarregar();
  });

  card.querySelector('#pTake').addEventListener('click', async (e) => {
    await awardHabit('pilula', e.currentTarget);
    const today = dayKey();
    const yesterday = dayKeyOffset(-1);
    const lastDay = state.stats?.lastPilulaDay || null;
    const continuingStreak = lastDay === yesterday;
    const newStreak = continuingStreak ? (state.stats?.pilulaStreak || 0) + 1 : 1;
    const best = Math.max(state.stats?.pilulaBestStreak || 0, newStreak);
    state = await window.jardim.state.patch({
      pilulaTakenDate: today,
      stats: { ...state.stats, pilulaStreak: newStreak, pilulaBestStreak: best, lastPilulaDay: today }
    });
    await bumpPlantVit('pilula', 15, e.currentTarget);
    await recordActionDay();
    await checkAchievements('pilula');
    renderCarregar();
    renderPlant(state); // sincroniza o balão de fala do morcego (senão a pílula fica "presa" lá)
  });
  card.querySelector('#pNext').addEventListener('click', async () => {
    const newOffset = offset + 1;
    state = await window.jardim.state.patch({ pilulaOffset: newOffset });
    renderCarregar();
    renderPlant(state);
  });
}

/* ---------- ÁGUA · copo OU garrafa + meta ml + bônus ---------- */
function getWaterCfg() {
  const w = state.water || {};
  const mode = w.mode === 'bottle' ? 'bottle' : 'cup';
  const defaultUnit = mode === 'bottle' ? 750 : 250;
  const unitMl = w.unitMl || defaultUnit;
  const goalMl = w.goalMl || 2000;
  const goalUnits = Math.max(1, Math.ceil(goalMl / unitMl));
  return { ...w, mode, unitMl, goalMl, goalUnits };
}

function renderWater() {
  const card = $('waterCard');
  if (!card) return;
  const cfg = getWaterCfg();
  const today = todayISO();
  const drunk = Math.max(0, Math.min(cfg.goalUnits, cfg.log?.[today] || 0));
  const drunkMl = drunk * cfg.unitMl;
  const done = drunkMl >= cfg.goalMl;
  const isBottle = cfg.mode === 'bottle';
  const unitLabel = isBottle ? 'garrafa' : 'copo';
  const unitsLabel = isBottle ? 'garrafas' : 'copos';
  const itemClass = isBottle ? 'water-bottle' : 'water-glass';
  const wrapClass = isBottle ? 'water-bottles' : 'water-glasses';

  const itemsHTML = Array.from({ length: cfg.goalUnits }, (_, i) => {
    const filled = i < drunk;
    return `<button class="${itemClass} ${filled ? 'full' : ''}" data-i="${i}" type="button" title="${filled ? 'Desmarcar' : 'Marcar'} ${unitLabel} ${i+1}"></button>`;
  }).join('');

  const countLabel = drunk === 1 ? unitLabel : unitsLabel;
  card.innerHTML = `
    <div class="water-head">
      <div class="water-icon">${ICN('droplet')}</div>
      <div class="water-meta">
        <div class="water-title">${done ? 'Meta cumprida' : 'Hora da água'} <span class="water-count">${drunk}/${cfg.goalUnits}</span></div>
        <div class="${wrapClass}">${itemsHTML}</div>
      </div>
      <button class="water-add ${done ? 'done' : ''}" id="waterAdd" type="button" ${done ? 'disabled' : ''}>+1 ${unitLabel}</button>
    </div>
  `;

  async function commit(targetUnits, srcEl, deltaForXp) {
    await setWaterToday(targetUnits);
    const newMl = targetUnits * cfg.unitMl;
    if (newMl >= cfg.goalMl && state.water?.bonusDate !== today) {
      const w2 = { ...(state.water || {}), bonusDate: today };
      state = await window.jardim.state.patch({ water: w2 });
      await awardHabit('agua', srcEl);
      await bumpPlantVit('water', 15, srcEl);
      window.jardim.notify('🌊 Meta de água cumprida', 'Hidratada e feliz. 💧');
    }
    if (deltaForXp > 0) {
      await recordActionDay();
      await checkAchievements('water');
    }
    renderWater();
  }

  const addBtn = card.querySelector('#waterAdd');
  if (addBtn && !done) {
    addBtn.addEventListener('click', async (e) => {
      const next = Math.min(cfg.goalUnits, drunk + 1);
      await commit(next, e.currentTarget, 1);
    });
  }

  card.querySelectorAll('.' + itemClass).forEach(g => {
    g.addEventListener('click', async (e) => {
      const idx = +e.currentTarget.dataset.i;
      const wasFilled = idx < drunk;
      const target = wasFilled ? idx : idx + 1;
      const delta = target - drunk;
      await commit(target, e.currentTarget, Math.max(0, delta));
    });
  });
}

function genWaterTimes(startHHMM, intervalMins, numUnits) {
  const [sh, sm] = (startHHMM || '09:00').split(':').map(Number);
  const start = sh * 60 + sm;
  const out = [];
  for (let i = 0; i < numUnits; i++) {
    const total = start + i * intervalMins;
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    out.push(String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0'));
  }
  return out;
}

async function setWaterToday(n) {
  const w = { ...(state.water || {}) };
  w.log = { ...(w.log || {}) };
  const prev = w.log[todayISO()] || 0;
  w.log[todayISO()] = n;
  state = await window.jardim.state.patch({ water: w });
  if (n > prev) celebrateCare('feed'); // deu água → o morcego "come" a frutinha
  // V8.3 · Tomou água → dismissa alertas pendentes de água do dia
  try {
    const pending = await _getPendingReminderKeys('agua');
    if (pending.length > 0) {
      const shortKeys = pending.map(k => k.substring(todayISO().length + 1));
      await _dismissReminderKeys(shortKeys);
      const card = $('waterCard');
      if (card) card.classList.remove('water-alert');
    }
  } catch (err) { console.warn('dismiss agua failed:', err); }
}

/* ---------- LEITURA · timer + card ---------- */
let leituraState = null;
let leituraTimer = null;

function renderReading() {
  const card = $('readingCard');
  if (!card) return;
  const r = state.reading || { goalMins: 15, log: {}, bonusDate: null };
  const goal = r.goalMins || 15;
  const today = todayISO();
  const done = Math.max(0, r.log?.[today] || 0);
  const pct = Math.min(100, Math.round((done / goal) * 100));
  const reached = done >= goal;

  // V7.1 · Atualiza o cardLeitura novo (botão na linha de ações diárias)
  const leituraSub = $('leituraSub');
  if (leituraSub) {
    if (leituraState) {
      const minsRun = Math.floor((leituraState.totalSecs - leituraState.secsLeft) / 60);
      leituraSub.textContent = `Em andamento · ${minsRun} min`;
    } else if (reached) {
      leituraSub.textContent = `✓ ${done}/${goal} min · meta`;
    } else {
      leituraSub.textContent = `${done}/${goal} min · +30 xp`;
    }
  }

  if (leituraState) {
    const secsRun = leituraState.totalSecs - leituraState.secsLeft;
    const minsRun = Math.floor(secsRun / 60);
    card.classList.add('running');
    card.innerHTML = `
      <div class="reading-head">
        <div class="reading-icon">📖</div>
        <div class="reading-meta">
          <div class="reading-title">${leituraState.running ? 'Leitura em andamento' : 'Leitura pausada'}</div>
          <div class="reading-count">${fmtMMSS(leituraState.secsLeft)} restantes · ${minsRun}min lidos · clique pra abrir</div>
        </div>
      </div>
      <div class="reading-bar"><div class="reading-bar-fill" style="width:${((leituraState.totalSecs - leituraState.secsLeft)/leituraState.totalSecs)*100}%"></div></div>
    `;
    card.onclick = () => openLeituraRunner();
    return;
  }

  card.classList.remove('running');
  card.onclick = null;
  const currentBook = getCurrentBook();
  const title = currentBook
    ? currentBook.title
    : (reached ? 'Leitura do dia · ✓' : 'Leitura do dia');
  const sub = currentBook
    ? `${done}/${goal} min hoje · pág. ${currentBook.progress || 0}${currentBook.pages ? '/'+currentBook.pages : ''}`
    : `${done}/${goal} min hoje`;
  card.innerHTML = `
    <div class="reading-head">
      <div class="reading-icon">📖</div>
      <div class="reading-meta">
        <div class="reading-title">${escapeHtml(title)}</div>
        <div class="reading-count">${sub}</div>
      </div>
      <div class="reading-actions">
        <button class="reading-lib" id="readingLib" type="button" title="Biblioteca">📚</button>
        <button class="reading-start" id="readingStart" type="button">${reached ? 'Ler mais' : `+${goal} min`}</button>
      </div>
    </div>
    <div class="reading-bar"><div class="reading-bar-fill" style="width:${pct}%"></div></div>
  `;
  card.querySelector('#readingStart').addEventListener('click', (e) => {
    e.stopPropagation();
    openLeitura();
  });
  card.querySelector('#readingLib').addEventListener('click', (e) => {
    e.stopPropagation();
    openBiblioteca();
  });
}

function getCurrentBook() {
  const books = state.reading?.books?.reading || [];
  if (!books.length) return null;
  const curId = state.reading?.currentBookId;
  if (curId) {
    const found = books.find(b => b.id === curId);
    if (found) return found;
  }
  return books[0];
}

function openBiblioteca() {
  let activeTab = 'reading';
  let tagFilter = '';
  const content = openModal(renderBibliotecaTabs(activeTab, tagFilter), '📚 Biblioteca', { modalKey: 'biblioteca' });

  function rerender() {
    content.innerHTML = renderBibliotecaTabs(activeTab, tagFilter);
    wire();
  }

  function wire() {
    content.querySelectorAll('[data-tab]').forEach(b => {
      b.addEventListener('click', () => { activeTab = b.dataset.tab; rerender(); });
    });
    content.querySelectorAll('[data-tag]').forEach(b => {
      b.addEventListener('click', () => { tagFilter = b.dataset.tag; rerender(); });
    });
    const yEdit = content.querySelector('#bibYearlyEdit');
    if (yEdit) yEdit.addEventListener('click', () => openEditYearlyGoal(() => openBiblioteca()));
    content.querySelectorAll('[data-edit-tags]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditBookTags(btn.dataset.editTags, () => openBiblioteca());
      });
    });
    content.querySelector('#bibAdd').addEventListener('click', () => {
      openAddBook(activeTab, async () => { rerender(); });
    });
    content.querySelectorAll('[data-book-action]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = btn.dataset.bookId;
        const action = btn.dataset.bookAction;
        if (action === 'start') await moveBook(id, 'wantToRead', 'reading');
        else if (action === 'progress') {
          const cur = (state.reading?.books?.reading || []).find(b => b.id === id);
          openBookProgressModal(cur, async (newPage) => {
            await updateBookProgress(id, newPage);
            openBiblioteca();
          });
          return;
        }
        else if (action === 'finish') {
          openBookFinishModal(async (rating) => {
            await finishBook(id, rating);
            openBiblioteca();
            renderReading();
          });
          return;
        }
        else if (action === 'unfinish') await moveBook(id, 'finished', 'reading');
        else if (action === 'set-current') await setCurrentBook(id);
        else if (action === 'delete') {
          if (!confirm('Apagar este livro do registro?')) return;
          await deleteBook(id, activeTab);
        }
        rerender();
        renderReading();
      });
    });
  }
  wire();
}

function openBookProgressModal(book, onSave) {
  const content = openModal(`
    <div class="cy-section">
      <div class="cy-label">Livro</div>
      <div style="font-family:'Fraunces',serif;font-size:15px;color:var(--ink);margin-bottom:8px">${escapeHtml(book?.title || 'Sem título')}</div>
    </div>
    <div class="cy-section">
      <div class="cy-label">Página atual${book?.pages ? ` (de ${book.pages})` : ''}</div>
      <input id="bkProg" type="number" class="cy-note" min="0" max="${book?.pages || 9999}" value="${book?.progress || 0}" autofocus>
    </div>
    <div class="cy-actions">
      <button class="b solid" id="bkProgSave" type="button">Salvar</button>
    </div>
  `, '📖 Atualizar progresso', { modalKey: 'bookprog' });
  const input = content.querySelector('#bkProg');
  setTimeout(() => input.focus(), 50);
  const save = async () => {
    const v = parseInt(input.value, 10);
    if (Number.isNaN(v) || v < 0) { alert('Página inválida.'); return; }
    closeModal();
    await onSave(v);
  };
  content.querySelector('#bkProgSave').addEventListener('click', save);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
}

function openBookFinishModal(onSave) {
  let selected = 5;
  const content = openModal(`
    <div class="cy-section">
      <div class="cy-label">Quantas estrelas?</div>
      <div class="bk-stars" id="bkStars">
        ${[1,2,3,4,5].map(n => `<button class="bk-star ${n <= selected ? 'on' : ''}" data-star="${n}" type="button">★</button>`).join('')}
      </div>
    </div>
    <div class="cy-actions">
      <button class="b solid" id="bkFinSave" type="button">Finalizar</button>
    </div>
  `, '✨ Finalizei!', { modalKey: 'bookfin' });
  function paint() {
    content.querySelectorAll('[data-star]').forEach(b => {
      b.classList.toggle('on', +b.dataset.star <= selected);
    });
  }
  content.querySelectorAll('[data-star]').forEach(b => {
    b.addEventListener('click', () => { selected = +b.dataset.star; paint(); });
  });
  content.querySelector('#bkFinSave').addEventListener('click', async () => {
    closeModal();
    await onSave(selected);
  });
}

function renderBibliotecaTabs(active, tagFilter = '') {
  const books = state.reading?.books || { reading: [], wantToRead: [], finished: [] };
  const counts = {
    reading: books.reading?.length || 0,
    wantToRead: books.wantToRead?.length || 0,
    finished: books.finished?.length || 0
  };
  const tabs = [
    { k: 'reading', label: 'Lendo' },
    { k: 'wantToRead', label: 'Quero ler' },
    { k: 'finished', label: 'Lidos' }
  ];
  const tabBar = tabs.map(t =>
    `<button class="bib-tab ${active === t.k ? 'sel' : ''}" data-tab="${t.k}" type="button">${t.label} <span class="bib-tab-n">${counts[t.k]}</span></button>`
  ).join('');

  // Meta livros/ano
  const yearlyGoal = state.reading?.yearlyGoal || 12;
  const yearNow = new Date().getFullYear();
  const finishedThisYear = (books.finished || []).filter(b => {
    const y = (b.finishedAt || '').slice(0, 4);
    return y === String(yearNow);
  }).length;
  const goalPct = Math.min(100, Math.round((finishedThisYear / yearlyGoal) * 100));

  // Coleta todas as tags únicas
  const allTags = new Set();
  Object.values(books).flat().forEach(b => (b.tags || []).forEach(t => allTags.add(t)));
  const tagsList = Array.from(allTags).sort();
  const tagChips = tagsList.length > 0
    ? `<div class="bib-tag-filter">
        <button class="bib-tag-chip ${!tagFilter ? 'sel' : ''}" data-tag="" type="button">Todas</button>
        ${tagsList.map(t => `<button class="bib-tag-chip ${tagFilter === t ? 'sel' : ''}" data-tag="${escapeHtml(t)}" type="button">${escapeHtml(t)}</button>`).join('')}
      </div>`
    : '';

  let list = books[active] || [];
  if (tagFilter) list = list.filter(b => (b.tags || []).includes(tagFilter));
  const curId = state.reading?.currentBookId;
  let body = '';
  if (list.length === 0) {
    body = `<div class="bib-empty">Nada por aqui ainda · adicione abaixo.</div>`;
  } else {
    body = list.map(b => renderBibBookItem(b, active, curId)).join('');
  }

  return `
    <div class="bib-yearly">
      <div class="bib-yearly-head">
        <span>📚 ${finishedThisYear} / ${yearlyGoal} livros em ${yearNow}</span>
        <button class="bib-yearly-edit" id="bibYearlyEdit" type="button" title="Ajustar meta">✎</button>
      </div>
      <div class="bib-yearly-bar"><div class="bib-yearly-fill" style="width:${goalPct}%"></div></div>
    </div>
    <div class="bib-tabs">${tabBar}</div>
    ${tagChips}
    <div class="bib-list">${body}</div>
    <div class="bib-add-row">
      <button class="b solid" id="bibAdd" type="button">+ Adicionar livro</button>
    </div>
  `;
}

function renderBibBookItem(b, list, curId) {
  const isCurrent = list === 'reading' && b.id === curId;
  let actions = '';
  if (list === 'reading') {
    const progress = b.pages ? `${b.progress || 0}/${b.pages} pág` : `pág. ${b.progress || 0}`;
    actions = `
      <div class="bib-book-meta">${progress}${isCurrent ? ' · <em>livro atual</em>' : ''}</div>
      <div class="bib-book-actions">
        ${!isCurrent ? `<button class="bib-act" data-book-action="set-current" data-book-id="${b.id}" type="button">Tornar atual</button>` : ''}
        <button class="bib-act" data-book-action="progress" data-book-id="${b.id}" type="button">Atualizar pág.</button>
        <button class="bib-act" data-book-action="finish" data-book-id="${b.id}" type="button">Finalizei</button>
        <button class="bib-act danger" data-book-action="delete" data-book-id="${b.id}" type="button">×</button>
      </div>`;
  } else if (list === 'wantToRead') {
    actions = `
      <div class="bib-book-actions">
        <button class="bib-act" data-book-action="start" data-book-id="${b.id}" type="button">Começar a ler</button>
        <button class="bib-act danger" data-book-action="delete" data-book-id="${b.id}" type="button">×</button>
      </div>`;
  } else {
    const stars = '★'.repeat(b.rating || 0) + '☆'.repeat(5 - (b.rating || 0));
    actions = `
      <div class="bib-book-meta">${stars} · finalizado ${b.finishedAt || ''}</div>
      <div class="bib-book-actions">
        <button class="bib-act" data-book-action="unfinish" data-book-id="${b.id}" type="button">Voltar a ler</button>
        <button class="bib-act danger" data-book-action="delete" data-book-id="${b.id}" type="button">×</button>
      </div>`;
  }
  const tags = (b.tags || []).length > 0
    ? `<div class="bib-book-tags">${b.tags.map(t => `<span class="bib-book-tag">${escapeHtml(t)}</span>`).join('')}</div>`
    : '';
  return `
    <div class="bib-book ${isCurrent ? 'current' : ''}" data-book-id="${b.id}">
      <div class="bib-book-title">${escapeHtml(b.title)}</div>
      ${b.author ? `<div class="bib-book-author">${escapeHtml(b.author)}</div>` : ''}
      ${tags}
      <button class="bib-book-tag-edit" data-edit-tags="${b.id}" type="button" title="Editar tags">🏷</button>
      ${actions}
    </div>
  `;
}

function openAddBook(targetList, onDone) {
  const content = openModal(`
    <div class="cy-section">
      <div class="cy-label">Título *</div>
      <input id="bkTitle" type="text" class="cy-note" maxlength="120" placeholder="ex: O Senhor dos Anéis">
    </div>
    <div class="cy-section">
      <div class="cy-label">Autor</div>
      <input id="bkAuthor" type="text" class="cy-note" maxlength="80" placeholder="Opcional">
    </div>
    <div class="cy-section">
      <div class="cy-label">Total de páginas</div>
      <input id="bkPages" type="number" class="cy-note" min="0" max="9999" placeholder="Opcional">
    </div>
    <div class="cy-section">
      <div class="cy-label">Tags (separadas por vírgula)</div>
      <input id="bkTags" type="text" class="cy-note" maxlength="120" placeholder="ex: fantasia, fic-cientifica">
    </div>
    <div class="cy-actions">
      <button class="b solid" id="bkSave" type="button">Adicionar</button>
    </div>
  `, '+ Novo livro', { modalKey: 'addbook' });

  content.querySelector('#bkSave').addEventListener('click', async () => {
    const title = content.querySelector('#bkTitle').value.trim();
    if (!title) { alert('Título é obrigatório.'); return; }
    const author = content.querySelector('#bkAuthor').value.trim();
    const pages = parseInt(content.querySelector('#bkPages').value, 10) || 0;
    const tagsRaw = content.querySelector('#bkTags').value.trim();
    const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : [];
    await addBook(targetList, { title, author, pages, tags });
    closeModal();
    if (onDone) onDone();
  });
  content.querySelector('#bkTitle').focus();
}

function openEditBookTags(bookId, onDone) {
  const books = state.reading?.books || {};
  let book = null;
  let listKey = null;
  for (const k of ['reading','wantToRead','finished']) {
    const found = (books[k] || []).find(b => b.id === bookId);
    if (found) { book = found; listKey = k; break; }
  }
  if (!book) return;
  const cur = (book.tags || []).join(', ');
  const content = openModal(`
    <div class="cy-section">
      <div class="cy-label">Tags (separadas por vírgula)</div>
      <input id="etTags" type="text" class="cy-note" maxlength="120" value="${escapeHtml(cur)}">
    </div>
    <div class="cy-actions">
      <button class="b solid" id="etSave" type="button">Salvar</button>
    </div>
  `, '🏷 Editar tags', { modalKey: 'edittags' });

  content.querySelector('#etTags').focus();
  content.querySelector('#etSave').addEventListener('click', async () => {
    const tagsRaw = content.querySelector('#etTags').value.trim();
    const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : [];
    const newBooks = { ...books };
    newBooks[listKey] = (newBooks[listKey] || []).map(b => b.id === bookId ? { ...b, tags } : b);
    state = await window.jardim.state.patch({
      reading: { ...(state.reading || {}), books: newBooks }
    });
    closeModal();
    if (onDone) onDone();
  });
}

function openEditYearlyGoal(onDone) {
  const cur = state.reading?.yearlyGoal || 12;
  const content = openModal(`
    <div class="cy-section">
      <div class="cy-label">Meta de livros em ${new Date().getFullYear()}</div>
      <input id="ygVal" type="number" class="cy-note" min="1" max="365" value="${cur}">
      <div style="font-size:11px;color:var(--muted);margin-top:6px">~1/mês = 12 · ~1/semana = 52 · livre, sem pressão.</div>
    </div>
    <div class="cy-actions">
      <button class="b solid" id="ygSave" type="button">Salvar</button>
    </div>
  `, '🎯 Meta anual', { modalKey: 'yearlygoal' });
  content.querySelector('#ygVal').focus();
  content.querySelector('#ygSave').addEventListener('click', async () => {
    const v = Math.max(1, Math.min(365, parseInt(content.querySelector('#ygVal').value, 10) || cur));
    state = await window.jardim.state.patch({
      reading: { ...(state.reading || {}), yearlyGoal: v }
    });
    closeModal();
    if (onDone) onDone();
  });
}

function newBookId() { return 'b' + Date.now() + Math.random().toString(36).slice(2, 6); }

async function addBook(list, fields) {
  const books = { ...(state.reading?.books || { reading: [], wantToRead: [], finished: [] }) };
  books[list] = [...(books[list] || [])];
  const item = {
    id: newBookId(),
    title: fields.title,
    author: fields.author || '',
    addedAt: todayISO(),
    tags: Array.isArray(fields.tags) ? fields.tags : []
  };
  if (list === 'reading') { item.pages = fields.pages || 0; item.progress = 0; item.startedAt = todayISO(); }
  if (list === 'finished') { item.rating = fields.rating || 0; item.finishedAt = todayISO(); }
  books[list].unshift(item);
  const reading = { ...(state.reading || {}), books };
  if (list === 'reading' && !reading.currentBookId) reading.currentBookId = item.id;
  state = await window.jardim.state.patch({ reading });
}

async function moveBook(id, from, to) {
  const books = { ...(state.reading?.books || {}) };
  books[from] = [...(books[from] || [])];
  books[to] = [...(books[to] || [])];
  const idx = books[from].findIndex(b => b.id === id);
  if (idx === -1) return;
  const [item] = books[from].splice(idx, 1);
  if (to === 'reading') { item.pages = item.pages || 0; item.progress = item.progress || 0; item.startedAt = item.startedAt || todayISO(); }
  if (to === 'finished') { item.finishedAt = todayISO(); item.rating = item.rating || 0; }
  books[to].unshift(item);
  const reading = { ...(state.reading || {}), books };
  if (from === 'reading' && reading.currentBookId === id) {
    reading.currentBookId = (books.reading[0]?.id) || null;
  }
  if (to === 'reading' && !reading.currentBookId) reading.currentBookId = item.id;
  state = await window.jardim.state.patch({ reading });
}

async function updateBookProgress(id, page) {
  const books = { ...(state.reading?.books || {}) };
  books.reading = (books.reading || []).map(b => b.id === id ? { ...b, progress: Math.max(0, page) } : b);
  state = await window.jardim.state.patch({ reading: { ...(state.reading || {}), books } });
}

async function finishBook(id, rating) {
  await moveBook(id, 'reading', 'finished');
  const books = { ...(state.reading?.books || {}) };
  books.finished = (books.finished || []).map(b => b.id === id ? { ...b, rating } : b);
  state = await window.jardim.state.patch({ reading: { ...(state.reading || {}), books } });
  if (rating >= 4) await award(30);
}

async function setCurrentBook(id) {
  state = await window.jardim.state.patch({ reading: { ...(state.reading || {}), currentBookId: id } });
}

async function deleteBook(id, list) {
  const books = { ...(state.reading?.books || {}) };
  books[list] = (books[list] || []).filter(b => b.id !== id);
  const reading = { ...(state.reading || {}), books };
  if (reading.currentBookId === id) reading.currentBookId = books.reading?.[0]?.id || null;
  state = await window.jardim.state.patch({ reading });
}

function openLeitura() {
  if (leituraState) { openLeituraRunner(); return; }
  openLeituraSetup();
}

// V7.2 · Setup da leitura · mostra biblioteca + começar (Lucas: "botão pra cadastrar biblioteca dentro do modal")
function openLeituraSetup() {
  const r = state.reading || { goalMins: 15, log: {}, bonusDate: null };
  const goal = r.goalMins || 15;
  const today = todayISO();
  const done = Math.max(0, r.log?.[today] || 0);
  const reached = done >= goal;
  const currentBook = getCurrentBook();
  const html = `
    <div class="leitura-setup">
      <div class="leitura-setup-status">
        ${reached ? `<div class="leitura-status-tag done">✓ Meta de hoje atingida (${done}/${goal} min)</div>` : `<div class="leitura-status-tag">${done}/${goal} min hoje</div>`}
      </div>
      ${currentBook ? `
        <div class="leitura-current-book">
          <div class="leitura-bk-icon">📖</div>
          <div class="leitura-bk-body">
            <div class="leitura-bk-title">${escapeHtml(currentBook.title)}</div>
            ${currentBook.author ? `<div class="leitura-bk-author">${escapeHtml(currentBook.author)}</div>` : ''}
            ${currentBook.pages ? `<div class="leitura-bk-progress">Página ${currentBook.progress || 0}/${currentBook.pages}</div>` : ''}
          </div>
        </div>
      ` : '<div class="leitura-empty-book">Nenhum livro em leitura · escolhe um na biblioteca</div>'}
      <div class="leitura-setup-actions">
        <button class="b solid" id="lStart" type="button">${reached ? `Ler mais (+${goal} min)` : `Começar +${goal} min`}</button>
        <button class="b ghost" id="lBib" type="button">📚 Biblioteca</button>
      </div>
    </div>
  `;
  const content = openModal(html, '📖 Leitura do dia', { modalKey: 'leitura-setup' });
  content.querySelector('#lStart').addEventListener('click', () => {
    closeModal();
    leituraState = {
      secsLeft: goal * 60,
      totalSecs: goal * 60,
      running: true
    };
    startLeituraTimer();
    openLeituraRunner();
    renderReading();
  });
  content.querySelector('#lBib').addEventListener('click', () => {
    closeModal();
    openBiblioteca();
  });
}

function openLeituraRunner() {
  if (!leituraState) return;
  const content = openModal(`
    <div class="bloco-runner">
      <div class="bloco-phase" id="lPhase">${leituraState.running ? 'Leitura' : 'Pausada'}</div>
      <div class="bloco-time" id="lTime">${fmtMMSS(leituraState.secsLeft)}</div>
      <div class="mobi-actions">
        <button class="b solid" id="lPause" type="button">${leituraState.running ? 'Pausar' : 'Continuar'}</button>
        <button class="b ghost" id="lHide" type="button">Ocultar (segue rodando)</button>
        <button class="b ghost" id="lDone" type="button">Parei aqui</button>
      </div>
      <div class="bloco-xp">Cada minuto lido conta · +20xp ao bater a meta do dia.</div>
    </div>
  `, '📖 Leitura em andamento');

  content.querySelector('#lPause').addEventListener('click', () => {
    leituraState.running = !leituraState.running;
    content.querySelector('#lPause').textContent = leituraState.running ? 'Pausar' : 'Continuar';
    content.querySelector('#lPhase').textContent = leituraState.running ? 'Leitura' : 'Pausada';
    renderReading();
  });
  content.querySelector('#lHide').addEventListener('click', () => closeModal());
  content.querySelector('#lDone').addEventListener('click', async () => {
    await finishLeitura(false);
  });
}

function startLeituraTimer() {
  if (leituraTimer) clearInterval(leituraTimer);
  leituraTimer = setInterval(tickLeitura, 1000);
  ensureMiniTick();
}

async function tickLeitura() {
  if (!leituraState) { clearInterval(leituraTimer); leituraTimer = null; return; }
  if (!leituraState.running) return;
  leituraState.secsLeft--;
  if (leituraState.secsLeft <= 0) {
    await finishLeitura(true);
    return;
  }
  renderReading();
  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) {
    const t = scrim.querySelector('#lTime');
    if (t) t.textContent = fmtMMSS(leituraState.secsLeft);
  }
}

async function finishLeitura(completed) {
  if (!leituraState) return;
  const secsRun = leituraState.totalSecs - leituraState.secsLeft;
  const minsRun = Math.max(1, Math.round(secsRun / 60));
  clearInterval(leituraTimer); leituraTimer = null;
  leituraState = null;
  ensureMiniTick();

  const today = todayISO();
  const r = { ...(state.reading || { goalMins: 15, log: {}, bonusDate: null }) };
  r.log = { ...(r.log || {}) };
  r.log[today] = (r.log[today] || 0) + minsRun;
  const goal = r.goalMins || 15;
  const reached = r.log[today] >= goal;
  const giveBonus = reached && r.bonusDate !== today;
  if (giveBonus) r.bonusDate = today;
  state = await window.jardim.state.patch({ reading: r });

  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) {
    const content = scrim.querySelector('.scrim-content');
    if (content) {
      const msg = giveBonus
        ? `Meta do dia cumprida · +${20 + minsRun} xp`
        : completed
          ? `${minsRun} min de leitura · +${minsRun} xp`
          : `${minsRun} min lidos · +${minsRun} xp`;
      content.innerHTML = `
        <div class="pilula">
          <div class="pilula-icon">📖</div>
          <div class="pilula-title">${giveBonus ? 'Meta cumprida' : 'Tempo registrado'}</div>
          <div class="pilula-body">${msg}</div>
          <div class="pilula-actions"><button class="b solid" id="lFinish" type="button">Obrigada</button></div>
        </div>
      `;
      const btn = content.querySelector('#lFinish');
      await awardHabit('leitura', btn);
      btn.addEventListener('click', closeModal);
    } else {
      await awardHabit('leitura');
    }
  } else {
    await awardHabit('leitura');
    if (giveBonus) window.jardim.notify('📖 Meta de leitura', `+${20 + minsRun} xp pro seu cuidado.`);
  }
  if (giveBonus) await bumpPlantVit('reading', 15);
  // Hidden achievement "Aurora": leu antes das 8h
  const hour = new Date().getHours();
  if (hour < 8) {
    const today2 = dayKey();
    const lastDay = state.stats?.lastEarlyReadingDay || null;
    if (lastDay !== today2) {
      state = await window.jardim.state.patch({
        stats: {
          ...state.stats,
          earlyReadingDays: (state.stats?.earlyReadingDays || 0) + 1,
          lastEarlyReadingDay: today2
        }
      });
    }
  }
  await recordActionDay();
  await checkAchievements('reading');
  renderReading();
}

/* ---------- BLOCO DE NOTAS ---------- */
function newNoteId() { return 'n' + Date.now() + Math.random().toString(36).slice(2, 6); }

/* ============ SKINCARE (banco de produtos + 2 rotinas · check da rotina inteira dá XP) ============ */
const SKIN_LIB = {"demaquilante":{"label":"Demaquilar","name":"Óleo/bálsamo","icon":"🧴","info":{"funcao":"Remove maquiagem/protetor antes da limpeza (primeiro passo da 'dupla limpeza').","aplicar":"Óleo/bálsamo na pele SECA, massageie, emulsione com água e enxágue.","esperar":"Siga pra limpeza normal.","regra":"Só precisa nos dias de maquiagem/protetor pesado."}},"micelar":{"label":"Demaquilar","name":"Água micelar","icon":"💧","info":{"funcao":"Retira protetor solar e sujeira leve antes da limpeza — pré-limpeza suave.","aplicar":"Embeba um algodão e passe pelo rosto até sair limpo. Não precisa enxaguar (mas pode).","esperar":"Siga pra limpeza normal.","regra":"Use nos dias que passou protetor/maquiagem. Complementa a limpeza, não substitui."}},"limpeza":{"label":"Limpeza","name":"","icon":"🧼","info":{"funcao":"Tira sujeira e oleosidade e prepara a pele pros ativos.","aplicar":"Rosto molhado, uma noz em círculos suaves 30-60s, enxágue com água morna.","esperar":"Seque no toque. Pode seguir na hora.","regra":"Suave > agressiva — limpar demais irrita e dá rebote de óleo."}},"tonico":{"label":"Tônico","name":"","icon":"🌿","info":{"funcao":"Reequilibra e prepara a pele pós-limpeza.","aplicar":"Com as mãos ou algodão após limpar.","esperar":"Segue quando secar ao toque.","regra":"Evite tônicos com álcool (adstringentes) — ressecam."}},"vitc":{"label":"Antioxidante","name":"Vitamina C","icon":"🍊","info":{"funcao":"Protege dos radicais livres do dia e ajuda no colágeno/viço.","aplicar":"Poucas gotas no rosto seco, de manhã, antes do hidratante.","esperar":"~1min pra absorver antes do próximo.","regra":"Oxidou (amarela/marrom) = trocar. Prefira com ácido ferúlico."}},"niacinamida":{"label":"Equilíbrio","name":"Niacinamida","icon":"✨","info":{"funcao":"Controla óleo E reforça a barreira — coringa pro verão oleoso e pro inverno seco.","aplicar":"Sérum antes do hidratante, manhã ou noite. Combina com quase tudo.","esperar":"~1min pra absorver.","regra":"5% já resolve; acima de 10% pode irritar sem ganho."}},"azelaico":{"label":"Antimanchas","name":"Ácido azelaico","icon":"🌼","info":{"funcao":"Uniformiza o tom, ajuda em manchas/vermelhidão e acne — bem tolerado.","aplicar":"Fina camada na pele limpa, manhã ou noite.","esperar":"~5min antes do hidratante.","regra":"Pode arder de leve no começo; combina bem com niacinamida."}},"hialuronico":{"label":"Umectante","name":"Ác. hialurônico","icon":"💦","info":{"funcao":"Puxa água pra pele — hidratação e efeito 'plump'.","aplicar":"Na pele ÚMIDA (senão rouba água da pele), antes do hidratante.","esperar":"Sele por cima com hidratante em ~1min.","regra":"Em ar seco, sempre selar com creme — senão resseca."}},"esfoliante":{"label":"Esfoliação","name":"AHA/BHA","icon":"🧪","info":{"funcao":"Renova textura e desobstrui poro (bônus, não essencial).","aplicar":"À noite, na pele limpa e seca. 1-2x/semana pra começar.","esperar":"~10-20min antes do hidratante.","regra":"NUNCA na mesma noite do retinoide. Protetor no dia seguinte."}},"retinoide":{"label":"Renovação","name":"Retinoide","icon":"🌙","info":{"funcao":"Renovação celular, o principal anti-idade. Efeito em 4-12 semanas.","aplicar":"Pele SECA (~15min após lavar). Uma ERVILHA pro rosto todo, evitando os olhos.","esperar":"~15-20min antes do hidratante. Primeiras 3 semanas: sanduíche (hidratante→retinal→hidratante).","regra":"Nunca nos olhos. Só à noite. Comece 2x/semana. Irritou? Recua."}},"peptideos":{"label":"Firmeza","name":"Peptídeos","icon":"🔗","info":{"funcao":"Sinalizam colágeno — promissor, mas evidência ainda emergente.","aplicar":"Sérum antes do hidratante.","esperar":"~1min.","regra":"Marketing corre na frente da ciência — complemento, não milagre."}},"serum":{"label":"Tratamento","name":"Sérum","icon":"🧴","info":{"funcao":"Concentrado de ativo — o passo de 'tratamento'.","aplicar":"Poucas gotas na pele limpa, antes do hidratante.","esperar":"~1min pra absorver.","regra":"Do mais fino (aquoso) pro mais denso é a ordem geral."}},"ceramidas":{"label":"Barreira","name":"Ceramidas","icon":"🧱","info":{"funcao":"Reforça a barreira da pele — reduz sensibilidade e ressecamento.","aplicar":"Creme/sérum de ceramidas antes ou junto do hidratante.","esperar":"Pode ser o próprio hidratante.","regra":"Ótimo aliado quando o retinoide/ácido deixa a pele reativa."}},"hidratante":{"label":"Hidratação","name":"","icon":"💧","info":{"funcao":"Sela a hidratação e fortalece a barreira — habilita tolerar os ativos.","aplicar":"Camada fina na pele levemente úmida, rosto e pescoço.","esperar":"Último passo à noite. De dia, ~1min antes do protetor.","regra":"Barreira boa = menos irritação. Não pule."}},"olhos":{"label":"Contorno dos olhos","name":"","icon":"👁️","info":{"funcao":"Cuida da pele fina ao redor dos olhos (hidratação/olheira).","aplicar":"Ponto de arroz, batidinha suave com o anelar, no osso da órbita.","esperar":"Antes do hidratante do rosto.","regra":"Não puxe a pele; nunca leve retinoide forte pra tão perto do olho."}},"protetor":{"label":"Proteção","name":"Protetor solar","icon":"☀️","info":{"funcao":"Anti-idade nº1 na literatura — contextual pra você (baixa exposição).","aplicar":"Última etapa da manhã, generoso (2 dedos pro rosto + pescoço).","esperar":"~15min antes de sair/pegar sol.","regra":"Reaplique a cada 2-3h SE exposto. Sem janela/sol, o ganho é marginal — sem culpa."}},"mascara":{"label":"Máscara","name":"Argila/hidratante","icon":"🎭","info":{"funcao":"Tratamento pontual (argila = óleo; hidratante = barreira).","aplicar":"1-2x/semana sobre pele limpa, no tempo da embalagem.","esperar":"Enxágue e siga a rotina normal.","regra":"Argila não pode ressecar demais — tire antes de 'gretar'."}},"custom":{"label":"Passo","name":"","icon":"🧴","info":{}}};
const DEFAULT_SKINCARE = {
  am: [{type:'limpeza'},{type:'vitc'},{type:'hidratante'},{type:'protetor'}],
  pm: [{type:'micelar'},{type:'limpeza'},{type:'niacinamida'},{type:'hidratante'}],
  log: {}
};
let _skinEdit = false;
function skinCfg(){ const sc = state.skincare; if (sc && Array.isArray(sc.am) && Array.isArray(sc.pm)){ sc.log = sc.log || {}; return sc; } return { am: DEFAULT_SKINCARE.am.map(x=>({...x})), pm: DEFAULT_SKINCARE.pm.map(x=>({...x})), log: {} }; }
const _skinL = (s) => SKIN_LIB[s && s.type] || SKIN_LIB.custom;
const skinIcon = (s) => _skinL(s).icon || '🧴';
const skinTitle = (s) => (s.title && s.title.trim()) || _skinL(s).label;
const skinIngr = (s) => _skinL(s).name || '';
function skinStepHtml(r, s, i){
  if (_skinEdit) return '<div class="sc-step edit"><span class="sc-ic">'+skinIcon(s)+'</span>'
    + '<span class="sc-txt"><span class="sc-tt" contenteditable="true" data-r="'+r+'" data-i="'+i+'" data-f="title">'+escapeHtml(skinTitle(s))+'</span>'
    + '<span class="sc-pp" contenteditable="true" data-r="'+r+'" data-i="'+i+'" data-f="product" data-ph="produto (opcional)">'+escapeHtml(s.product||'')+'</span></span>'
    + '<button class="sc-x" data-r="'+r+'" data-i="'+i+'" title="Remover">×</button></div>';
  const sub = [skinIngr(s), s.product].filter(Boolean).join(' · ');
  return '<div class="sc-step"><span class="sc-ic">'+skinIcon(s)+'</span>'
    + '<span class="sc-txt"><span class="sc-tt">'+escapeHtml(skinTitle(s))+'</span>'+(sub?'<span class="sc-sub">'+escapeHtml(sub)+'</span>':'')+'</span>'
    + '<button class="sc-info-b" data-r="'+r+'" data-i="'+i+'" title="Info">ⓘ</button></div>';
}
function renderSkincare(){
  const card = document.getElementById('skincareCard'); if (!card) return;
  // Persiste a rotina padrão na 1ª vez (senão não vai pro snapshot → celular não mostra).
  if (!state.skincare || !Array.isArray(state.skincare.am)) {
    window.jardim.state.patch({ skincare: { am: DEFAULT_SKINCARE.am.map(x=>({...x})), pm: DEFAULT_SKINCARE.pm.map(x=>({...x})), log: {} } }).then(s => { state = s; renderSkincare(); }).catch(()=>{});
    return;
  }
  const sc = skinCfg();
  const today = dayKey();
  const log = sc.log[today] || {};
  const routine = (r, name) => {
    const steps = sc[r] || [];
    return '<div class="sc-routine '+(log[r]?'done':'')+'">'
      + '<div class="sc-rtop"><span class="sc-rname">'+name+'</span>'
      + '<button class="sc-check '+(log[r]?'on':'')+'" data-r="'+r+'" type="button">'+(log[r]?'✓ feito':'marcar feito')+'</button></div>'
      + '<div class="sc-steps">'+(steps.length?steps.map((x,i)=>skinStepHtml(r,x,i)).join(''):'<div class="sc-empty">Sem produtos — toque em <b>editar</b> e adicione.</div>')+'</div>'
      + (_skinEdit?'<button class="sc-add" data-r="'+r+'" type="button">+ adicionar produto</button>':'')+'</div>';
  };
  card.style.display = '';
  card.innerHTML = '<div class="sc-head"><span class="label">🧴 Skincare</span>'
    + '<button class="sc-edit" id="scEdit" type="button">'+(_skinEdit?'✓ pronto':'editar')+'</button></div>'
    + routine('am','☀️ Manhã') + routine('pm','🌙 Noite');
  document.getElementById('scEdit').onclick = async () => { _skinEdit = !_skinEdit; if (!_skinEdit) await saveSkinEdits(); renderSkincare(); };
  card.querySelectorAll('.sc-check').forEach(b => b.onclick = () => toggleSkinRoutine(b.dataset.r));
  card.querySelectorAll('.sc-add').forEach(b => b.onclick = () => openSkinPicker(b.dataset.r));
  card.querySelectorAll('.sc-info-b').forEach(b => b.onclick = () => openSkinInfo(b.dataset.r, +b.dataset.i));
  if (_skinEdit){
    card.querySelectorAll('.sc-x').forEach(b => b.onclick = async () => { await removeSkinStep(b.dataset.r, +b.dataset.i); });
    card.querySelectorAll('[contenteditable]').forEach(el => el.addEventListener('blur', saveSkinEdits));
  }
}
async function saveSkinEdits(){
  const card = document.getElementById('skincareCard'); if (!card) return;
  const sc = skinCfg();
  card.querySelectorAll('[contenteditable]').forEach(el => { const r=el.dataset.r, i=+el.dataset.i, f=el.dataset.f; if (sc[r] && sc[r][i]) sc[r][i][f] = (el.textContent||'').trim(); });
  state = await window.jardim.state.patch({ skincare: sc });
}
async function removeSkinStep(r, i){ const sc = skinCfg(); if (sc[r]) sc[r].splice(i,1); state = await window.jardim.state.patch({ skincare: sc }); renderSkincare(); }
async function toggleSkinRoutine(r){
  const sc = skinCfg(); const today = dayKey();
  const log = sc.log[today] = sc.log[today] || {};
  const was = !!log[r]; log[r] = !was;
  state = await window.jardim.state.patch({ skincare: sc });
  if (!was && log[r]) { await awardHabit('skincare_' + r); await recordActionDay(); celebrateCare('play'); }
  renderSkincare();
}
function openSkinPicker(r){
  const scrim = document.getElementById('skinPickScrim'); if (!scrim) return;
  const grid = document.getElementById('skinPickGrid');
  grid.innerHTML = Object.keys(SKIN_LIB).map(k => { const t = SKIN_LIB[k]; return '<button class="sc-pcard" data-k="'+k+'" type="button"><span class="sc-pic">'+t.icon+'</span><span class="sc-pl">'+escapeHtml(t.label)+(t.name?'<em>'+escapeHtml(t.name)+'</em>':'')+'</span></button>'; }).join('');
  grid.querySelectorAll('.sc-pcard').forEach(b => b.onclick = async () => {
    const k = b.dataset.k; const sc = skinCfg(); sc[r] = sc[r] || [];
    sc[r].push(k === 'custom' ? { type:'custom', title:'Novo passo', product:'' } : { type:k });
    state = await window.jardim.state.patch({ skincare: sc });
    scrim.classList.remove('show'); _skinEdit = true; renderSkincare();
  });
  scrim.classList.add('show');
}
function openSkinInfo(r, i){
  const sc = skinCfg(); const s = sc[r] && sc[r][i]; if (!s) return;
  const inf = _skinL(s).info || {}; const scrim = document.getElementById('skinInfoScrim'); if (!scrim) return;
  document.getElementById('skinInfoTitle').textContent = skinTitle(s);
  const rows = [['Função', inf.funcao], ['Como usar', inf.aplicar], ['Esperar', inf.esperar], ['Regra', inf.regra]].filter(x => x[1]);
  document.getElementById('skinInfoBody').innerHTML = rows.map(x => '<div class="sc-inf-row"><b>'+x[0]+'</b><span>'+escapeHtml(x[1])+'</span></div>').join('') || '<div class="sc-inf-row"><span>Passo personalizado.</span></div>';
  scrim.classList.add('show');
}

/* ============ FINANCEIRO (Fase A · manual · schema pronto p/ Pluggy depois) ============ */
const FIN_CATS = ['Tenho','Receber','Fixo','Variável','Cartão'];
const FIN_ICON = { 'Tenho':'💰','Receber':'📥','Fixo':'📌','Variável':'🔀','Cartão':'💳' };
let _finMonth = null; // 'YYYY-MM' que está sendo visto
function _finNow(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function finMonth(){ if(!_finMonth) _finMonth=_finNow(); return _finMonth; }
function finShift(mes,d){ let [y,m]=mes.split('-').map(Number); m+=d; while(m>12){m-=12;y++;} while(m<1){m+=12;y--;} return y+'-'+String(m).padStart(2,'0'); }
function finMonthLabel(mes){ const [y,m]=mes.split('-').map(Number); const N=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']; return N[m-1]+' '+y; }
function fmtBRL(v){ return 'R$ ' + (Number(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2, maximumFractionDigits:2}); }
function finRows(){ const f=state.financeiro; return (f && Array.isArray(f.rows)) ? f.rows : []; }
async function finPatch(rows){ state = await window.jardim.state.patch({ financeiro: { rows } }); }
let _finIdc = 0; function finNewId(){ return 'loc-'+Date.now()+'-'+(++_finIdc); }
function finMonthRows(mes){ return finRows().filter(r => r.mes === mes); }
function finSummarize(mes){
  const rows = finMonthRows(mes);
  let tenho=0, receber=0, fixo=0, varv=0, cartao=0;
  for (const r of rows){ const v=Number(r.valor)||0;
    if (r.cat==='Tenho') tenho+=v; else if (r.cat==='Receber') receber+=v;
    else if (r.cat==='Fixo') fixo+=v; else if (r.cat==='Variável') varv+=v; else if (r.cat==='Cartão') cartao+=v; }
  const previsto = fixo+varv+cartao;
  return { tenho, receber, fixo, varv, cartao, previsto, sobra: tenho + receber - previsto };
}
function renderFinanceiro(){
  const card = document.getElementById('financeiroCard'); if (!card) return;
  if (state.finEnabled !== true) { card.style.display = 'none'; card.innerHTML = ''; return; } // módulo desligado por padrão
  const mes = finMonth(); const s = finSummarize(mes);
  const sobraCls = s.sobra >= 0 ? 'pos' : 'neg';
  card.style.display = '';
  card.innerHTML = '<div class="fin-card-head"><span class="label">💰 Finanças</span><span class="fin-mes">'+finMonthLabel(mes)+'</span></div>'
    + '<div class="fin-sobra '+sobraCls+'"><span>Sobra do mês</span><b>'+fmtBRL(s.sobra)+'</b></div>'
    + '<div class="fin-mini"><span>Tenho <b>'+fmtBRL(s.tenho)+'</b></span><span>A receber <b>'+fmtBRL(s.receber)+'</b></span><span>Contas <b>'+fmtBRL(s.previsto)+'</b></span></div>'
    + '<button class="fin-open" id="finOpen" type="button">Gerenciar finanças →</button>';
  document.getElementById('finOpen').onclick = openFinFull;
}
function openFinFull(){ const o=document.getElementById('finFull'); if(!o) return; o.classList.add('show'); renderFinFull(); }
function closeFinFull(){ const o=document.getElementById('finFull'); if(o) o.classList.remove('show'); }
function renderFinFull(){
  const body = document.getElementById('finFullBody'); if (!body) return;
  const mes = finMonth(); const sum = finSummarize(mes);
  document.getElementById('finFullMonth').textContent = finMonthLabel(mes);
  const sobraCls = sum.sobra >= 0 ? 'pos' : 'neg';
  let html = '<div class="fin-sum">'
    + '<div class="fin-sum-row"><span>Tenho</span><b>'+fmtBRL(sum.tenho)+'</b></div>'
    + '<div class="fin-sum-row"><span>A receber</span><b>'+fmtBRL(sum.receber)+'</b></div>'
    + '<div class="fin-sum-row"><span>Contas (fixo+variável+cartão)</span><b>−'+fmtBRL(sum.previsto)+'</b></div>'
    + '<div class="fin-sum-row total '+sobraCls+'"><span>Sobra</span><b>'+fmtBRL(sum.sobra)+'</b></div></div>';
  for (const cat of FIN_CATS){
    const rows = finMonthRows(mes).filter(r => r.cat === cat);
    const tot = rows.reduce((a,r)=>a+(Number(r.valor)||0),0);
    html += '<div class="fin-cat"><div class="fin-cat-head"><span>'+FIN_ICON[cat]+' '+cat+'</span><span class="fin-cat-tot">'+fmtBRL(tot)+'</span></div>';
    html += rows.map(r => '<div class="fin-row '+(r.status==='Pago'?'pago':'')+'">'
      + '<button class="fin-chk" data-id="'+r.id+'" title="Marcar pago">'+(r.status==='Pago'?'✓':'')+'</button>'
      + '<span class="fin-rl" data-edit="'+r.id+'">'+escapeHtml(r.label||'—')+(r.venc?'<em>dia '+r.venc+'</em>':'')+'</span>'
      + '<span class="fin-rv" data-edit="'+r.id+'">'+fmtBRL(r.valor)+'</span></div>').join('');
    html += '<button class="fin-addrow" data-cat="'+cat+'" type="button">+ adicionar em '+cat+'</button></div>';
  }
  if (!finMonthRows(mes).length) html += '<button class="fin-rollover" id="finRollover" type="button">Copiar estrutura do mês anterior</button>';
  html += '<div id="finBankSection"></div>';
  body.innerHTML = html;
  renderFinBank();
  body.querySelectorAll('.fin-chk').forEach(b => b.onclick = () => finTogglePago(b.dataset.id));
  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openFinEditor(b.dataset.edit));
  body.querySelectorAll('.fin-addrow').forEach(b => b.onclick = () => openFinEditor(null, b.dataset.cat));
  const rb = document.getElementById('finRollover'); if (rb) rb.onclick = finRollover;
}
async function finTogglePago(id){
  const rows = finRows().map(r => r.id===id ? {...r, status: r.status==='Pago'?'Previsto':'Pago'} : r);
  await finPatch(rows); renderFinFull(); renderFinanceiro();
}
async function finRollover(){
  const mes = finMonth(); if (finMonthRows(mes).length) return;
  const prev = finShift(mes,-1);
  let tpl = finMonthRows(prev); if (!tpl.length) tpl = finMonthRows(finShift(mes,1));
  const add = tpl.map(t => ({ id: finNewId(), label:t.label, mes, cat:t.cat, valor: t.cat==='Tenho'?0:(Number(t.valor)||0), status:'Previsto', venc:t.venc??null, nota:t.nota||'' }));
  await finPatch([...finRows(), ...add]); renderFinFull(); renderFinanceiro();
}
function openFinEditor(id, cat){
  const editing = id ? finRows().find(r => r.id===id) : null;
  document.getElementById('finEdId').value = id || '';
  document.getElementById('finEdLabel').value = editing ? (editing.label||'') : '';
  document.getElementById('finEdValor').value = editing ? (editing.valor||'') : '';
  document.getElementById('finEdVenc').value = editing && editing.venc ? editing.venc : '';
  const sel = document.getElementById('finEdCat'); sel.innerHTML = FIN_CATS.map(c => '<option'+((editing?editing.cat:cat)===c?' selected':'')+'>'+c+'</option>').join('');
  document.getElementById('finEdDel').style.display = id ? '' : 'none';
  document.getElementById('finEditor').classList.add('show');
}
function closeFinEditor(){ document.getElementById('finEditor').classList.remove('show'); }
async function saveFinEditor(){
  const id = document.getElementById('finEdId').value;
  const label = (document.getElementById('finEdLabel').value||'').trim();
  const valor = parseFloat(String(document.getElementById('finEdValor').value).replace(',','.'))||0;
  const cat = document.getElementById('finEdCat').value;
  const vraw = document.getElementById('finEdVenc').value; const venc = vraw?Math.min(31,Math.max(1,+vraw)):null;
  if (!label && !valor){ closeFinEditor(); return; }
  let rows = finRows();
  if (id){ rows = rows.map(r => r.id===id ? {...r, label, valor, cat, venc} : r); }
  else { rows = [...rows, { id: finNewId(), label: label||'Nova linha', mes: finMonth(), cat, valor, status:'Previsto', venc, nota:'' }]; }
  await finPatch(rows); closeFinEditor(); renderFinFull(); renderFinanceiro();
}
async function delFinEditor(){
  const id = document.getElementById('finEdId').value; if (!id){ closeFinEditor(); return; }
  await finPatch(finRows().filter(r => r.id!==id)); closeFinEditor(); renderFinFull(); renderFinanceiro();
}

/* ---- Pluggy (banco automático) — UI no renderer ---- */
async function renderFinBank(){
  const el = document.getElementById('finBankSection'); if (!el) return;
  let has = false; try { has = await window.jardim.pluggy.hasSecret(); } catch (e) {}
  if (!has){
    el.innerHTML = '<div class="fin-bank"><div class="fin-bank-h">🏦 Banco automático (Pluggy)</div>'
      + '<p class="fin-bank-p">Cole as credenciais Pluggy pra puxar saldos e faturas automaticamente.</p>'
      + '<input id="plgId" class="fin-ed-in" placeholder="Client ID" autocomplete="off">'
      + '<input id="plgSecret" class="fin-ed-in" type="password" placeholder="Client Secret" autocomplete="off" style="margin-top:6px">'
      + '<button class="fin-open" id="plgSaveSecret" style="margin-top:8px">Salvar credenciais</button>'
      + '<div class="fin-bank-msg" id="plgMsg"></div></div>';
    document.getElementById('plgSaveSecret').onclick = async () => {
      const cid = document.getElementById('plgId').value, cs = document.getElementById('plgSecret').value;
      if (!cid || !cs){ document.getElementById('plgMsg').textContent = 'Preencha os dois campos.'; return; }
      await window.jardim.pluggy.saveSecret(cid, cs); renderFinBank();
    };
    return;
  }
  let items = [], st = null;
  try { items = await window.jardim.pluggy.items(); } catch (e) {}
  try { st = await window.jardim.pluggy.status(); } catch (e) {}
  const when = st && st.ts ? new Date(st.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
  const hasExtrato = !!(state.pluggy && state.pluggy.extrato && (state.pluggy.extrato.accounts || []).length);
  el.innerHTML = '<div class="fin-bank"><div class="fin-bank-h">🏦 Banco automático</div>'
    + '<p class="fin-bank-p">' + items.length + ' banco(s) conectado(s) · atualizado ' + when + '</p>'
    + '<div class="fin-bank-btns"><button class="fin-open" id="plgConnect" type="button">+ Conectar banco</button>'
    + '<button class="fin-open" id="plgSync" type="button">Sincronizar agora</button></div>'
    + (hasExtrato ? '<button class="fin-open" id="plgExtrato" type="button" style="margin-top:6px">📄 Ver extrato</button>' : '')
    + '<button class="fin-bank-purge" id="plgPurge" type="button">Remover dados do banco</button>'
    + '<div class="fin-bank-msg" id="plgMsg"></div></div>';
  document.getElementById('plgConnect').onclick = async () => {
    document.getElementById('plgMsg').textContent = 'Abrindo…';
    const r = await window.jardim.pluggy.connect();
    document.getElementById('plgMsg').textContent = (r && r.err) ? ('Erro: ' + r.err) : '';
  };
  document.getElementById('plgSync').onclick = async (e) => {
    e.target.textContent = 'Sincronizando…';
    const r = await window.jardim.pluggy.syncNow();
    document.getElementById('plgMsg').textContent = (r && r.ok) ? ('OK · ' + (r.banks || 0) + ' saldos · ' + (r.cards || 0) + ' faturas') : ('Erro: ' + ((r && (r.err || r.msg)) || 'falhou'));
  };
  const ex = document.getElementById('plgExtrato'); if (ex) ex.onclick = openExtrato;
  document.getElementById('plgPurge').onclick = async () => { await window.jardim.pluggy.purge(); };
}
function openExtrato(){
  const scrim = document.getElementById('extratoScrim'); if (!scrim) return;
  const accs = (state.pluggy && state.pluggy.extrato && state.pluggy.extrato.accounts) || [];
  const html = accs.map(a => '<div class="ext-acc"><div class="ext-acc-h">' + escapeHtml(a.label || '') + '</div>'
    + (a.txs || []).map(t => '<div class="ext-row"><span class="ext-d">' + (t.d || '').slice(5) + '</span>'
      + '<span class="ext-t">' + escapeHtml(t.t || '') + '</span>'
      + '<span class="ext-v ' + (t.v < 0 ? 'out' : 'in') + '">' + fmtBRL(t.v) + '</span></div>').join('')
    + '</div>').join('') || '<div class="fin-empty">Sem extrato ainda.</div>';
  document.getElementById('extratoBody').innerHTML = html;
  scrim.classList.add('show');
}
function renderNotes() {
  const card = $('notesCard');
  if (!card) return;
  const items = state.notes?.items || [];
  const last3 = [...items].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 3);

  let preview = '';
  if (last3.length === 0) {
    preview = `<div class="notes-empty">Nenhuma nota ainda · começa registrando uma ideia.</div>`;
  } else {
    preview = last3.map(n => {
      const snippet = (n.body || '').slice(0, 60).replace(/\n/g, ' ');
      return `<button class="note-item" data-note-id="${n.id}" type="button">
        <div class="note-item-title">${escapeHtml(n.title || 'Sem título')}</div>
        ${snippet ? `<div class="note-item-snippet">${escapeHtml(snippet)}${(n.body || '').length > 60 ? '…' : ''}</div>` : ''}
      </button>`;
    }).join('');
  }

  card.innerHTML = `
    <div class="notes-head">
      <div class="notes-icon">${ICN('note')}</div>
      <div class="notes-meta">
        <div class="notes-title">Notas</div>
        <div class="notes-sub">${items.length} nota${items.length === 1 ? '' : 's'} · ideias, listas, lembretes</div>
      </div>
      <button class="notes-new" id="notesNew" type="button">+ Nova</button>
    </div>
    <div class="notes-preview">${preview}</div>
    ${items.length > 3 ? `<button class="notes-all" id="notesAll" type="button">Ver todas (${items.length}) →</button>` : ''}
  `;

  card.querySelector('#notesNew').addEventListener('click', () => openNote(null));
  card.querySelectorAll('.note-item').forEach(b => {
    b.addEventListener('click', () => openNote(b.dataset.noteId));
  });
  const allBtn = card.querySelector('#notesAll');
  if (allBtn) allBtn.addEventListener('click', openNotesList);
}

// Markdown mini-parser: bold/italic/headers/listas/quebras
function renderMarkdown(text) {
  if (!text) return '';
  // Escape HTML primeiro pra segurança
  let safe = escapeHtml(text);
  // Listas: agrupa linhas começando com "- " ou "* "
  const lines = safe.split('\n');
  const out = [];
  let listOpen = false;
  for (const line of lines) {
    const li = /^[-*] (.+)$/.exec(line);
    if (li) {
      if (!listOpen) { out.push('<ul>'); listOpen = true; }
      out.push('<li>' + li[1] + '</li>');
      continue;
    }
    if (listOpen) { out.push('</ul>'); listOpen = false; }
    out.push(line);
  }
  if (listOpen) out.push('</ul>');
  let html = out.join('\n');
  // Headers (linha começando com #)
  html = html.replace(/^### (.+)$/gm, '<h5>$1</h5>');
  html = html.replace(/^## (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^# (.+)$/gm, '<h3>$1</h3>');
  // Bold **texto**
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  // Italic *texto* (não captura ** já consumido)
  html = html.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  // Code inline `código`
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  // Quebras: linhas vazias viram paragraph break, simples \n vira <br>
  const paragraphs = html.split(/\n\n+/).map(p => {
    if (/^<(h\d|ul|ol|p|blockquote)/i.test(p.trim())) return p;
    return p.trim() ? '<p>' + p.replace(/\n/g, '<br>') + '</p>' : '';
  }).filter(Boolean);
  return paragraphs.join('\n');
}

function openNote(id) {
  const items = state.notes?.items || [];
  const note = id ? items.find(n => n.id === id) : null;
  let draft = note
    ? { ...note, tags: note.tags || [] }
    : { id: newNoteId(), title: '', body: '', tags: [], createdAt: Date.now(), updatedAt: Date.now() };
  let viewMode = false; // false = edit, true = preview markdown

  function bodyHTML() {
    if (viewMode) {
      return `<div class="note-md-preview">${renderMarkdown(draft.body) || '<em style="color:var(--muted)">Sem conteúdo</em>'}</div>`;
    }
    return `<textarea id="noteBody" class="note-body-input" rows="10" placeholder="Escreve aqui · suporta **negrito**, *itálico*, # títulos, - listas, \`código\`">${escapeHtml(draft.body)}</textarea>`;
  }

  const content = openModal(`
    <div class="cy-section">
      <input id="noteTitle" type="text" class="note-title-input" maxlength="120" placeholder="Título" value="${escapeHtml(draft.title)}">
    </div>
    <div class="cy-section">
      <div class="cy-label" style="display:flex;justify-content:space-between;align-items:center">
        <span>Conteúdo</span>
        <button class="b ghost" id="noteToggleView" type="button" style="font-size:11px;padding:3px 9px">👁 Visualizar</button>
      </div>
      <div id="noteBodyHost">${bodyHTML()}</div>
    </div>
    <div class="cy-section">
      <div class="cy-label">Tags (separadas por vírgula)</div>
      <input id="noteTags" type="text" class="cy-note" maxlength="120" placeholder="ex: trabalho, ideias" value="${escapeHtml((draft.tags || []).join(', '))}">
    </div>
    <div class="cy-actions">
      <button class="b solid" id="noteSave" type="button">Salvar</button>
      ${id ? '<button class="b danger" id="noteDel" type="button">Apagar</button>' : ''}
    </div>
  `, note ? '📝 Editar nota' : '📝 Nova nota', { modalKey: 'note' });

  const titleEl = content.querySelector('#noteTitle');
  const tagsEl = content.querySelector('#noteTags');
  if (!note) titleEl.focus();

  // Sync inputs antes de qualquer ação
  const syncDraft = () => {
    draft.title = titleEl.value.trim();
    const bEl = content.querySelector('#noteBody');
    if (bEl) draft.body = bEl.value;
    const raw = tagsEl.value.trim();
    draft.tags = raw ? raw.split(',').map(t => t.trim()).filter(Boolean) : [];
  };

  // Toggle view/edit
  content.querySelector('#noteToggleView').addEventListener('click', () => {
    syncDraft();
    viewMode = !viewMode;
    content.querySelector('#noteBodyHost').innerHTML = bodyHTML();
    content.querySelector('#noteToggleView').textContent = viewMode ? '✏ Editar' : '👁 Visualizar';
  });

  content.querySelector('#noteSave').addEventListener('click', async () => {
    syncDraft();
    if (!draft.title && !draft.body) { closeModal(); return; }
    draft.updatedAt = Date.now();
    const allItems = [...(state.notes?.items || [])];
    const idx = allItems.findIndex(n => n.id === draft.id);
    if (idx >= 0) allItems[idx] = draft;
    else allItems.push(draft);
    state = await window.jardim.state.patch({ notes: { ...(state.notes || {}), items: allItems } });
    renderNotes();
    closeModal();
  });
  const delBtn = content.querySelector('#noteDel');
  if (delBtn) delBtn.addEventListener('click', async () => {
    if (!confirm('Apagar esta nota?')) return;
    const allItems = (state.notes?.items || []).filter(n => n.id !== draft.id);
    state = await window.jardim.state.patch({ notes: { ...(state.notes || {}), items: allItems } });
    renderNotes();
    closeModal();
  });
}

function openNotesList() {
  const items = state.notes?.items || [];
  let query = '';
  let tagFilter = '';

  function rerender() {
    const allTags = new Set();
    items.forEach(n => (n.tags || []).forEach(t => allTags.add(t)));
    const tagsList = Array.from(allTags).sort();
    const tagChips = tagsList.length > 0
      ? `<div class="bib-tag-filter" style="margin:8px 0 4px">
          <button class="bib-tag-chip ${!tagFilter ? 'sel' : ''}" data-tag="" type="button">Todas</button>
          ${tagsList.map(t => `<button class="bib-tag-chip ${tagFilter === t ? 'sel' : ''}" data-tag="${escapeHtml(t)}" type="button">${escapeHtml(t)}</button>`).join('')}
        </div>`
      : '';

    const filtered = items
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .filter(n => {
        if (tagFilter && !(n.tags || []).includes(tagFilter)) return false;
        if (!query) return true;
        const q = query.toLowerCase();
        return (n.title || '').toLowerCase().includes(q) || (n.body || '').toLowerCase().includes(q);
      });
    const body = filtered.length
      ? filtered.map(n => {
          const snippet = (n.body || '').slice(0, 80).replace(/\n/g, ' ');
          const date = new Date(n.updatedAt || n.createdAt || Date.now()).toLocaleDateString('pt-BR');
          const tagsHtml = (n.tags || []).length > 0
            ? `<div class="note-item-tags">${n.tags.map(t => `<span class="bib-book-tag">${escapeHtml(t)}</span>`).join('')}</div>`
            : '';
          return `<button class="note-item" data-note-id="${n.id}" type="button">
            <div class="note-item-title">${escapeHtml(n.title || 'Sem título')}</div>
            ${snippet ? `<div class="note-item-snippet">${escapeHtml(snippet)}${(n.body||'').length > 80 ? '…' : ''}</div>` : ''}
            ${tagsHtml}
            <div class="note-item-date">${date}</div>
          </button>`;
        }).join('')
      : `<div class="notes-empty">Nenhuma nota${query ? ' com "' + escapeHtml(query) + '"' : ''}${tagFilter ? ' com tag "' + escapeHtml(tagFilter) + '"' : ''}</div>`;
    content.innerHTML = `
      <div class="notes-search">
        <input id="notesSearch" type="text" placeholder="Buscar nas notas…" value="${escapeHtml(query)}">
      </div>
      ${tagChips}
      <div class="notes-listfull">${body}</div>
      <div class="cy-actions">
        <button class="b solid" id="notesNewBig" type="button">+ Nova nota</button>
      </div>
    `;
    wire();
  }

  function wire() {
    const s = content.querySelector('#notesSearch');
    s.addEventListener('input', (e) => { query = e.target.value; rerender(); s.focus(); });
    content.querySelectorAll('[data-tag]').forEach(b => {
      b.addEventListener('click', () => { tagFilter = b.dataset.tag; rerender(); });
    });
    content.querySelectorAll('.note-item').forEach(b => {
      b.addEventListener('click', () => { closeModal(); setTimeout(() => openNote(b.dataset.noteId), 50); });
    });
    content.querySelector('#notesNewBig').addEventListener('click', () => { closeModal(); setTimeout(() => openNote(null), 50); });
  }

  const content = openModal('', `📝 Todas as notas (${items.length})`, { modalKey: 'notes-list' });
  rerender();
}

/* ---------- CICLO · Diário do Jardim (DIU-aware) ---------- */
const FLOW_LEVELS = [
  { v: 0, label: 'Nada', color: 'transparent', border: '#d0c4a8' },
  { v: 1, label: 'Spotting', color: '#fbe4d8', border: '#e8b29c' },
  { v: 2, label: 'Leve', color: '#e89e8a', border: '#c87a64' },
  { v: 3, label: 'Médio', color: '#c2603f', border: '#9c4a2c' },
  { v: 4, label: 'Forte', color: '#8b3a26', border: '#6e2b1a' }
];
const COLOR_OPTIONS = [
  { v: 'pink',  label: 'Rosa',     bg: '#f5b8b8' },
  { v: 'red',   label: 'Vermelho', bg: '#c2603f' },
  { v: 'brown', label: 'Marrom',   bg: '#7a5236' }
];
// V7.2 · "Outros sintomas" virou "Humor predominante" (Lucas: variações pra prestar atenção)
const SYMPTOMS = [
  { k: 'calmo',         label: 'Tranquilo',     icon: '🙂' },
  { k: 'alegre',        label: 'Alegre',        icon: '😊' },
  { k: 'confiante',     label: 'Confiante',     icon: '💪' },
  { k: 'sensivel',      label: 'Sensível',      icon: '🥺' },
  { k: 'triste',        label: 'Triste',        icon: '😞' },
  { k: 'ansioso',       label: 'Ansioso',       icon: '😰' },
  { k: 'irritado',      label: 'Irritado',      icon: '😡' },
  { k: 'sobrecarregado',label: 'Sobrecarregado',icon: '🌪️' },
  { k: 'apatico',       label: 'Apático',       icon: '😶' },
  { k: 'cansado',       label: 'Cansado',       icon: '😴' }
];

function daysAgoISO(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function getCycleEntry(date) {
  return (state.cycle?.entries || {})[date] || null;
}

function renderCycle() {
  const card = $('cycleCard');
  if (!card) return;
  const c = state.cycle || { enabled: true, entries: {} };
  if (!c.enabled) {
    card.style.display = 'none';
    return;
  }
  card.style.display = '';

  const today = todayISO();
  const todayEntry = getCycleEntry(today);
  const alert = detectCycleAlert();

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const date = daysAgoISO(6 - i);
    const entry = getCycleEntry(date);
    const lvl = entry ? FLOW_LEVELS[entry.flow || 0] : FLOW_LEVELS[0];
    return `<div class="cycle-day ${date === today ? 'today' : ''}" title="${date}${entry ? ' · ' + lvl.label : ''}" style="background:${lvl.color};border-color:${lvl.border}"></div>`;
  }).join('');

  const todayBadge = todayEntry
    ? `<span class="cycle-today-badge" style="background:${FLOW_LEVELS[todayEntry.flow||0].color};border-color:${FLOW_LEVELS[todayEntry.flow||0].border}"></span> ${FLOW_LEVELS[todayEntry.flow||0].label}`
    : '<em>Ainda não registrou</em>';

  const totalEntries = Object.keys(c.entries || {}).length;
  card.innerHTML = `
    ${alert ? `<div class="cycle-alert"><span>${alert.icon}</span><span class="cycle-alert-text">${alert.text}</span><button class="cycle-alert-x" id="cycleAlertX" type="button" title="Dispensar">×</button></div>` : ''}
    <div class="cycle-head">
      <div class="cycle-icon">${ICN('heart')}</div>
      <div class="cycle-meta">
        <div class="cycle-title">Como foi hoje?</div>
        <div class="cycle-today">${todayBadge}</div>
      </div>
      <div class="cycle-actions">
        ${totalEntries > 0 ? `<button class="cycle-hist" id="cycleHist" type="button" title="Histórico">${ICN('calendar')}</button>` : ''}
        <button class="cycle-cta" id="cycleOpen" type="button">${todayEntry ? 'Editar' : 'Registrar'}</button>
      </div>
    </div>
    <div class="cycle-days" title="Últimos 7 dias">${last7}</div>
  `;
  card.querySelector('#cycleOpen').addEventListener('click', () => openCycle(today));
  const histBtn = card.querySelector('#cycleHist');
  if (histBtn) histBtn.addEventListener('click', () => openCycleHistory());
  const x = card.querySelector('#cycleAlertX');
  if (x && alert) x.addEventListener('click', async () => {
    const c2 = { ...(state.cycle || {}) };
    c2.dismissedAlerts = { ...(c2.dismissedAlerts || {}), [alert.key]: true };
    state = await window.jardim.state.patch({ cycle: c2 });
    renderCycle();
  });
}

function openCycleHistory() {
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let sparkWindow = 30;

  function rerender() {
    const entries = state.cycle?.entries || {};
    const monthEntries = Object.keys(entries).filter(d => {
      const [y, m] = d.split('-').map(Number);
      return y === viewYear && (m - 1) === viewMonth;
    });
    const monthFlowDays = monthEntries.filter(d => (entries[d].flow || 0) > 0).length;
    const symptomDays = monthEntries.filter(d => Object.values(entries[d].symptoms || {}).some(v => v)).length;

    const months = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    const dayNames = ['D','S','T','Q','Q','S','S'];

    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push('<div class="cal-cell empty"></div>');
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const e = entries[iso];
      const flow = e?.flow || 0;
      const lvl = FLOW_LEVELS[flow];
      const isToday = iso === todayISO();
      const isFuture = new Date(viewYear, viewMonth, d) > today;
      const hasSym = e && Object.values(e.symptoms || {}).some(v => v);
      cells.push(`
        <button class="cal-cell ${isToday ? 'today' : ''} ${isFuture ? 'future' : ''} ${e ? 'has-entry' : ''}"
                data-cell-date="${iso}" type="button" ${isFuture ? 'disabled' : ''}>
          <span class="cal-day">${d}</span>
          ${flow > 0 ? `<span class="cal-drop" style="background:${lvl.color};border-color:${lvl.border}"></span>` : ''}
          ${hasSym ? '<span class="cal-sym">·</span>' : ''}
        </button>
      `);
    }

    const monthLabel = `${months[viewMonth]} ${viewYear}`;

    content.innerHTML = `
      <div class="cal-nav">
        <button class="cal-nav-btn" id="calPrev" type="button">‹</button>
        <div class="cal-label">${monthLabel}</div>
        <button class="cal-nav-btn" id="calNext" type="button" ${viewYear === today.getFullYear() && viewMonth === today.getMonth() ? 'disabled' : ''}>›</button>
      </div>
      <div class="cal-stats">${monthFlowDays} dia${monthFlowDays === 1 ? '' : 's'} com sangramento · ${symptomDays} com sintomas</div>
      <div class="cal-weekdays">${dayNames.map(n => `<div>${n}</div>`).join('')}</div>
      <div class="cal-grid">${cells.join('')}</div>
      <div class="cal-legend">
        ${FLOW_LEVELS.slice(1).map(l => `<div class="cal-legend-item"><span class="cal-legend-drop" style="background:${l.color};border-color:${l.border}"></span>${l.label}</div>`).join('')}
      </div>
      <div class="cal-sparkline-host">
        <div class="cal-sparkline-tabs">
          <span class="cal-sparkline-label">Tendência</span>
          <button class="cal-sparkline-chip ${sparkWindow === 30 ? 'sel' : ''}" data-spark="30" type="button">30d</button>
          <button class="cal-sparkline-chip ${sparkWindow === 90 ? 'sel' : ''}" data-spark="90" type="button">90d</button>
        </div>
        ${renderCycleSparkline(entries, sparkWindow)}
      </div>
    `;

    content.querySelector('#calPrev').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      rerender();
    });
    content.querySelector('#calNext').addEventListener('click', () => {
      if (viewYear === today.getFullYear() && viewMonth === today.getMonth()) return;
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      rerender();
    });
    content.querySelectorAll('[data-cell-date]').forEach(b => {
      b.addEventListener('click', () => {
        const date = b.dataset.cellDate;
        closeModal();
        setTimeout(() => openCycle(date), 60);
      });
    });
    content.querySelectorAll('[data-spark]').forEach(b => {
      b.addEventListener('click', () => {
        sparkWindow = parseInt(b.dataset.spark, 10) || 30;
        rerender();
      });
    });
  }

  const content = openModal('', '🗓 Histórico do diário', { modalKey: 'cycle-hist' });
  rerender();
}

function renderCycleSparkline(entries, windowDays) {
  // Gera bars representando flow level (0-4) ao longo da janela.
  // Cada bar = 1 dia. Cor da bar pega de FLOW_LEVELS[flow].color.
  const today = new Date();
  const bars = [];
  let withFlowCount = 0;
  let withSymptomsCount = 0;
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    const e = entries[iso];
    const flow = e?.flow || 0;
    const sym = e && Object.values(e.symptoms || {}).some(v => v);
    if (flow > 0) withFlowCount++;
    if (sym) withSymptomsCount++;
    bars.push({ flow, sym, iso, day: d.getDate() });
  }
  const W = 100; // SVG viewBox width unit
  const H = 32;
  const barW = W / bars.length;
  const maxFlow = 4;
  const svgBars = bars.map((b, i) => {
    if (b.flow === 0 && !b.sym) {
      // dia vazio: linha cinza fininha no eixo
      return `<rect x="${(i * barW).toFixed(2)}" y="${H - 1}" width="${(barW * 0.85).toFixed(2)}" height="1" fill="#d0c4a8"/>`;
    }
    const h = b.flow > 0 ? (b.flow / maxFlow) * (H - 4) : 2;
    const y = H - h;
    const lvl = FLOW_LEVELS[b.flow] || FLOW_LEVELS[0];
    const color = b.flow > 0 ? lvl.color : 'transparent';
    const stroke = b.flow > 0 ? lvl.border : '#d0c4a8';
    const symDot = b.sym ? `<circle cx="${(i * barW + barW * 0.42).toFixed(2)}" cy="${(H - 0.5).toFixed(2)}" r="0.7" fill="#946d24"/>` : '';
    return `<rect x="${(i * barW).toFixed(2)}" y="${y.toFixed(2)}" width="${(barW * 0.85).toFixed(2)}" height="${h.toFixed(2)}" fill="${color}" stroke="${stroke}" stroke-width="0.3" rx="0.5"/>${symDot}`;
  }).join('');
  return `
    <svg class="cal-sparkline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${svgBars}</svg>
    <div class="cal-sparkline-summary">${withFlowCount} dia${withFlowCount === 1 ? '' : 's'} com fluxo · ${withSymptomsCount} com sintomas em ${windowDays}d</div>
  `;
}

function detectCycleAlert() {
  const c = state.cycle || {};
  const entries = c.entries || {};
  const dismissed = c.dismissedAlerts || {};
  const today = todayISO();

  // alerta 1: spotting (flow=1) em 7+ dias consecutivos contando até hoje
  let spottingStreak = 0;
  for (let i = 0; i < 30; i++) {
    const d = daysAgoISO(i);
    const e = entries[d];
    if (e && e.flow === 1) spottingStreak++;
    else break;
  }
  if (spottingStreak >= 7) {
    const key = `spotting7-${today}`;
    if (!dismissed[key]) return {
      key, icon: '🩸',
      text: `Spotting há ${spottingStreak} dias seguidos · pode valer mencionar na próxima consulta.`
    };
  }

  // alerta 2: sangramento forte (flow=4) em algum dos últimos 14 dias se DIU hormonal
  if (c.iudType === 'hormonal') {
    for (let i = 0; i < 14; i++) {
      const d = daysAgoISO(i);
      const e = entries[d];
      if (e && e.flow === 4) {
        const key = `heavyHormonal-${d}`;
        if (!dismissed[key]) return {
          key, icon: '⚠️',
          text: `Sangramento forte em ${d} · com DIU hormonal isso é raro · vale conversar com o ginecologista.`
        };
      }
    }
  }

  // alerta 3: ausência total de fluxo >=2 nos últimos 60 dias (só se DIU hormonal)
  if (c.iudType === 'hormonal' && Object.keys(entries).length > 5) {
    let anyFlow = false;
    for (let i = 0; i < 60; i++) {
      const d = daysAgoISO(i);
      const e = entries[d];
      if (e && e.flow >= 2) { anyFlow = true; break; }
    }
    if (!anyFlow) {
      const key = `absence60-${today}`;
      if (!dismissed[key]) return {
        key, icon: '🌙',
        text: 'Sem menstruação nos últimos 2 meses · comum no Mirena, mas confirmar com o médico é tranquilizador.'
      };
    }
  }

  return null;
}

function openCycle(date) {
  const existing = getCycleEntry(date) || { flow: 0, color: null, cramp: 0, symptoms: {}, note: '' };
  let draft = { ...existing, symptoms: { ...(existing.symptoms || {}) } };

  const dateLabel = date === todayISO() ? 'hoje' : (() => {
    const parts = date.split('-');
    const dt = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
    return `${dt.getDate()} ${months[dt.getMonth()]} ${dt.getFullYear()}`;
  })();
  const content = openModal(renderCycleForm(draft), `🌸 Como foi ${dateLabel}?`, { modalKey: 'cycle' });

  function rebind() {
    content.innerHTML = renderCycleForm(draft);
    wire();
  }

  function wire() {
    content.querySelectorAll('[data-flow]').forEach(b => {
      b.addEventListener('click', () => { draft.flow = +b.dataset.flow; rebind(); });
    });
    content.querySelectorAll('[data-color]').forEach(b => {
      b.addEventListener('click', () => { draft.color = (draft.color === b.dataset.color) ? null : b.dataset.color; rebind(); });
    });
    content.querySelectorAll('[data-cramp]').forEach(b => {
      b.addEventListener('click', () => { draft.cramp = +b.dataset.cramp; rebind(); });
    });
    content.querySelectorAll('[data-sym]').forEach(b => {
      b.addEventListener('click', () => { const k = b.dataset.sym; draft.symptoms[k] = !draft.symptoms[k]; rebind(); });
    });
    const noteEl = content.querySelector('#cyNote');
    if (noteEl) noteEl.addEventListener('input', (e) => { draft.note = e.target.value; });
    content.querySelector('#cySave').addEventListener('click', async (e) => {
      const c2 = { ...(state.cycle || {}), entries: { ...((state.cycle?.entries) || {}) } };
      c2.entries[date] = draft;
      state = await window.jardim.state.patch({ cycle: c2 });
      if (date === todayISO() && !existing.flow && draft.flow > 0) await award(5, e.currentTarget);
      await recordActionDay();
      await checkAchievements('cycle');
      renderCycle();
      closeModal();
    });
    const del = content.querySelector('#cyDel');
    if (del) del.addEventListener('click', async () => {
      if (!confirm('Apagar o registro deste dia?')) return;
      const c2 = { ...(state.cycle || {}), entries: { ...((state.cycle?.entries) || {}) } };
      delete c2.entries[date];
      state = await window.jardim.state.patch({ cycle: c2 });
      await checkAchievements('cycle');
      renderCycle();
      closeModal();
    });
  }
  wire();
}

function renderCycleForm(draft) {
  const flowChips = FLOW_LEVELS.map(f =>
    `<button class="cy-chip cy-flow ${draft.flow === f.v ? 'sel' : ''}" data-flow="${f.v}" type="button" style="--flow:${f.color};--flow-b:${f.border}">
      <span class="cy-flow-drop"></span>${f.label}
    </button>`).join('');
  const colorChips = draft.flow > 0
    ? COLOR_OPTIONS.map(c =>
      `<button class="cy-chip cy-color ${draft.color === c.v ? 'sel' : ''}" data-color="${c.v}" type="button" style="--col:${c.bg}">
        <span class="cy-color-dot"></span>${c.label}
      </button>`).join('')
    : '';
  const crampChips = [0,1,2,3].map(n =>
    `<button class="cy-chip ${draft.cramp === n ? 'sel' : ''}" data-cramp="${n}" type="button">${['Nenhuma','Leve','Média','Forte'][n]}</button>`
  ).join('');
  const symChips = SYMPTOMS.map(s =>
    `<button class="cy-chip ${draft.symptoms?.[s.k] ? 'sel' : ''}" data-sym="${s.k}" type="button">${s.icon} ${s.label}</button>`
  ).join('');

  return `
    <div class="cycle-form">
      <div class="cy-section">
        <div class="cy-label">Sangramento</div>
        <div class="cy-chips">${flowChips}</div>
      </div>
      ${draft.flow > 0 ? `
      <div class="cy-section">
        <div class="cy-label">Cor (se notou)</div>
        <div class="cy-chips">${colorChips}</div>
      </div>` : ''}
      <div class="cy-section">
        <div class="cy-label">Cólica</div>
        <div class="cy-chips">${crampChips}</div>
      </div>
      <div class="cy-section">
        <div class="cy-label">Humor predominante</div>
        <div class="cy-chips">${symChips}</div>
      </div>
      <div class="cy-section">
        <div class="cy-label">Nota (opcional)</div>
        <textarea id="cyNote" class="cy-note" placeholder="O que mais notou hoje" rows="2" maxlength="200">${escapeHtml(draft.note || '')}</textarea>
      </div>
      <div class="cy-actions">
        <button class="b solid" id="cySave" type="button">Salvar</button>
        <button class="b danger" id="cyDel" type="button">Apagar este dia</button>
      </div>
    </div>
  `;
}

/* ============================================================
 * GAMIFICAÇÃO · Achievements + Jardim Vivo + Caffeine Limiter
 *
 * Achievements: catálogo em código (não state); engine evalua por trigger ou rollover.
 * Plants: 4 plantas independentes com vitalidade 0-100, cycle-freeze automático.
 * Caffeine: rollover com grace day (streak quebra só com 2+ excedidos/semana).
 *
 * Strings em TIER_META/CAT_TEXTS/PLANT_MSGS — substituídas pelo JSON de review.
 * ============================================================ */

const TIER_META = {
  bronze:  { xp: 20,  color: '#cd7f32' },
  prata:   { xp: 50,  color: '#b0b0b0' },
  ouro:    { xp: 150, color: '#d4a017' },
  secreta: { xp: 75,  color: 'linear-gradient(135deg,#EB1271,#b87bd8)' }
};

const CAT_TEXTS = {
  unlockHeader: '✦ Conquista desbloqueada',
  xpSuffix: 'XP',
  tabTitle: 'Conquistas',
  lockedPlaceholder: '❓ Continue jogando',
  secretFooter: (n) => `${n} conquista${n === 1 ? '' : 's'} secreta${n === 1 ? '' : 's'} restante${n === 1 ? '' : 's'}`,
  emptyState: 'Nenhuma conquista ainda · comece a cuidar de você.'
};


/* ---------- v1.5 · Humor do dia do BLOB ---------- */
// Subtexto (voz do blob) por humor.
const MOOD_MSG = {
  radiante:  'tá radiante — obrigado por cuidar 💚',
  tranquila: 'de boa contigo por aqui',
  sede:      'tô com sede… bora um copo d’água? 💧',
  murcha:    'tô meio murcho hoje — um cuidado me reanima',
  escondida: 'sumido… aparece que eu volto 🌱',
};

// Humor do dia — DERIVADO ao vivo, NÃO escreve state. Reversível; a forma (estágio) nunca regride.
// Prioridade: cuidou-agora > descanso(fds/menstruada) > inação-longa > murcha > sede > vit-alta > tranquila.
function computeMood(state) {
  try {
    // 0) Perk-up: cuidou nos últimos segundos → radiante na hora.
    if (_lastCareTs && (Date.now() - _lastCareTs) < 6000) return 'radiante';

    const now = new Date();
    const dk = dayKey();
    // média de vitalidade das 4 plantas principais (um dos sinais)
    const plants = state.gamification?.plants || {};
    const vitVals = PLANT_KEYS.map(k => plants[k]?.vit ?? 100);
    const avgVit = vitVals.reduce((a, b) => a + b, 0) / (vitVals.length || 1);

    // 1) Dia de descanso: fim de semana ou fluxo menstrual → sem cobrança.
    const dow = now.getDay(); // 0=dom 6=sáb
    const isWeekend = dow === 0 || dow === 6;
    const menstruating = (state.cycle?.entries?.[dk]?.flow || 0) > 0;
    if (isWeekend || menstruating) return avgVit >= 60 ? 'radiante' : 'tranquila';

    // CAFÉ acima do limite hoje.
    const caf = state.negativeLimits?.caffeine;
    let coffeeOver = false;
    if (caf && caf.enabled) {
      const doses = (caf.log?.[dk] || []).reduce((a, e) => a + (e.doses || 1), 0);
      coffeeOver = doses > (caf.dailyLimit || 3);
    }
    // Inação.
    const actedToday = (state.stats?.actionDays || []).includes(dk);
    const longInactive = (state.gamification?.inactivePenaltyDays || 0) >= 2;

    // decisão (mais forte primeiro). 'sede' NÃO entra aqui — vem só do lembrete de água que disparou
    // (refreshSpeechAsync). Assim ele não fica com sede/lágrima pra sempre por heurístico de tempo.
    if (longInactive && !actedToday) return 'escondida';
    if (coffeeOver || avgVit < 30) return 'murcha';
    if (avgVit >= 70) return 'radiante';
    return 'tranquila';
  } catch (e) {
    console.warn('computeMood failed:', e);
    return 'tranquila';
  }
}

/* ---------- CATÁLOGO de Achievements ---------- */
// Cada entry: { id, name, desc, tier, category, hidden?, triggers, evaluator(state) }
// Evaluators são puros sobre state. NUNCA modificam.
const ACHIEVEMENT_CATALOG = [
  // 💧 HIDRATAÇÃO
  { id:'aqua-bronze', tier:'bronze', category:'hidratação', name:'Glub-glub, aaah!',
    desc:'Bateu meta de água em 1 dia',
    triggers:['water','rollover'],
    evaluator: (s) => {
      const goalUnits = Math.ceil((s.water?.goalMl || 2000) / (s.water?.unitMl || 250));
      return (s.water?.log?.[dayKey()] || 0) >= goalUnits;
    } },
  { id:'aqua-prata', tier:'prata', category:'hidratação', name:'Olha que hidratada!',
    desc:'7 dias atingindo meta de água',
    triggers:['water','rollover'],
    evaluator: (s) => {
      const goalUnits = Math.ceil((s.water?.goalMl || 2000) / (s.water?.unitMl || 250));
      const log = s.water?.log || {};
      return Object.values(log).filter(u => u >= goalUnits).length >= 7;
    } },
  { id:'aqua-ouro', tier:'ouro', category:'hidratação', name:'Squirt... digo, Squirtle! 💦',
    desc:'30 dias atingindo meta de água',
    triggers:['water','rollover'],
    evaluator: (s) => {
      const goalUnits = Math.ceil((s.water?.goalMl || 2000) / (s.water?.unitMl || 250));
      const log = s.water?.log || {};
      return Object.values(log).filter(u => u >= goalUnits).length >= 30;
    } },

  // 📖 LEITURA
  { id:'read-bronze', tier:'bronze', category:'leitura', name:'Performando',
    desc:'Marcou progresso em 1 livro',
    triggers:['reading','rollover'],
    evaluator: (s) => (s.reading?.books?.reading || []).some(b => (b.progress || 0) > 0) },
  { id:'read-prata', tier:'prata', category:'leitura', name:'Marcador Fiel',
    desc:'Leu em 14 dias diferentes',
    triggers:['reading','rollover'],
    evaluator: (s) => Object.values(s.reading?.log || {}).filter(m => m > 0).length >= 14 },
  { id:'read-ouro', tier:'ouro', category:'leitura', name:'Cinéfila só que de livros',
    desc:'Terminou 3 livros',
    triggers:['reading','rollover'],
    evaluator: (s) => (s.reading?.books?.finished || []).length >= 3 },

  // 🧘 MOBI
  { id:'mobi-bronze', tier:'bronze', category:'mobi', name:'Tchau escoliose',
    desc:'Fez 1 sessão completa de mobi',
    triggers:['mobi','rollover'],
    evaluator: (s) => (s.stats?.mobiSessions || 0) >= 1 },
  { id:'mobi-prata', tier:'prata', category:'mobi', name:'Coluna de gatinha',
    desc:'20 sessões de mobi acumuladas',
    triggers:['mobi','rollover'],
    evaluator: (s) => (s.stats?.mobiSessions || 0) >= 20 },
  { id:'mobi-ouro', tier:'ouro', category:'mobi', name:'Performancer da Volúpia',
    desc:'100 sessões de mobi',
    triggers:['mobi','rollover'],
    evaluator: (s) => (s.stats?.mobiSessions || 0) >= 100 },

  // 🎯 FOCO / BLOCO
  { id:'foco-bronze', tier:'bronze', category:'foco', name:'Focada',
    desc:'Completou 1 bloco de foco',
    triggers:['bloco','rollover'],
    evaluator: (s) => (s.stats?.blocoCount || 0) >= 1 },
  { id:'foco-prata', tier:'prata', category:'foco', name:'Comprometida',
    desc:'10 horas de bloco acumuladas',
    triggers:['bloco','rollover'],
    evaluator: (s) => (s.stats?.blocoMinutes || 0) >= 600 },
  { id:'foco-ouro', tier:'ouro', category:'foco', name:'Ao infinito e além',
    desc:'50 horas de bloco acumuladas',
    triggers:['bloco','rollover'],
    evaluator: (s) => (s.stats?.blocoMinutes || 0) >= 3000 },

  // 🌸 CICLO
  { id:'cycle-bronze', tier:'bronze', category:'ciclo', name:'Primeira Marca',
    desc:'Registrou 1 dia de ciclo',
    triggers:['cycle','rollover'],
    evaluator: (s) => Object.keys(s.cycle?.entries || {}).length >= 1 },
  { id:'cycle-prata', tier:'prata', category:'ciclo', name:'Mês Mapeado',
    desc:'Registrou 30 dias diferentes',
    triggers:['cycle','rollover'],
    evaluator: (s) => Object.keys(s.cycle?.entries || {}).length >= 30 },
  { id:'cycle-ouro', tier:'ouro', category:'ciclo', name:'Três Ciclos Completos',
    desc:'90 dias com pelo menos 1 registro/semana',
    triggers:['cycle','rollover'],
    evaluator: (s) => {
      const entries = Object.keys(s.cycle?.entries || {}).sort();
      if (entries.length < 12) return false; // mínimo 12 semanas
      // checa janela de 90 dias atrás, ≥1 entry por semana
      const now = new Date();
      let okWeeks = 0;
      for (let i = 0; i < 12; i++) {
        const weekStart = new Date(now); weekStart.setDate(now.getDate() - 7*i - 6);
        const weekEnd = new Date(now); weekEnd.setDate(now.getDate() - 7*i);
        const ws = weekStart.toISOString().slice(0,10);
        const we = weekEnd.toISOString().slice(0,10);
        if (entries.some(d => d >= ws && d <= we)) okWeeks++;
      }
      return okWeeks >= 12;
    } },

  // 🍃 CAFÉ (limite)
  { id:'caf-bronze', tier:'bronze', category:'café', name:'Limite Respeitado',
    desc:'1 dia dentro do limite de café',
    triggers:['coffee','rollover'],
    evaluator: (s) => {
      const cfg = s.negativeLimits?.caffeine;
      if (!cfg) return false;
      const today = dayKey();
      const entries = cfg.log?.[today] || [];
      const doses = entries.reduce((a, e) => a + (e.doses || 1), 0);
      return doses > 0 && doses <= cfg.dailyLimit;
    } },
  { id:'caf-prata', tier:'prata', category:'café', name:'Semana Equilibrada',
    desc:'7 dias seguidos no limite',
    triggers:['coffee','rollover'],
    evaluator: (s) => (s.negativeLimits?.caffeine?.streakUnderLimit || 0) >= 7 },

  // 💊 REMÉDIO
  { id:'med-bronze', tier:'bronze', category:'remédio', name:'Lembrei!',
    desc:'Tomou o remédio em 1 dia',
    triggers:['medication','rollover'],
    evaluator: (s) => (s.medication?.streakDays || 0) >= 1 || Object.keys(s.medication?.log || {}).length >= 1 },
  { id:'med-prata', tier:'prata', category:'remédio', name:'Em dia comigo',
    desc:'Tomou o remédio 7 dias seguidos',
    triggers:['medication','rollover'],
    evaluator: (s) => (s.medication?.streakDays || 0) >= 7 },
  { id:'med-ouro', tier:'ouro', category:'remédio', name:'Rotina inquebrável',
    desc:'Tomou o remédio 30 dias seguidos',
    triggers:['medication','rollover'],
    evaluator: (s) => (s.medication?.streakDays || 0) >= 30 },

  // 🌳 CONSISTÊNCIA
  { id:'cons-bronze', tier:'bronze', category:'consistência', name:'Sempre presente',
    desc:'7 dias com pelo menos 1 cuidado registrado',
    triggers:['rollover','any'],
    evaluator: (s) => (s.stats?.actionDays || []).length >= 7 },
  { id:'cons-prata', tier:'prata', category:'consistência', name:'Dia redondo',
    desc:'4 cuidados em dia no mesmo dia (água, leitura, mobi, pílula)',
    triggers:['rollover','plant'],
    evaluator: (s) => {
      const plants = s.gamification?.plants || {};
      const keys = ['water','reading','mobi','pilula'];
      return keys.every(k => (plants[k]?.vit || 0) > 70);
    } },
  { id:'cons-ouro', tier:'ouro', category:'consistência', name:'Rainha do cuidado',
    desc:'30 dias com pelo menos 3 cuidados em dia',
    triggers:['rollover','plant'],
    // Aproximação simples: streakHealthyDays incrementa em rollover. TODO: tracking dedicado.
    evaluator: (s) => (s.gamification?.streakHealthyDays || 0) >= 30 },

  // 🔮 SECRETAS
  { id:'s-aurora', tier:'secreta', category:'secreta', hidden: true, name:'Aurora',
    desc:'Leu antes das 8h em 3 dias',
    triggers:['reading'],
    // Aproximação: precisa timestamp por leitura. Usa contador stats.earlyReadingDays se >= 3.
    evaluator: (s) => (s.stats?.earlyReadingDays || 0) >= 3 },
  { id:'s-sete-estrelas', tier:'secreta', category:'secreta', hidden: true, name:'Sete-Estrelas',
    desc:'Mobi nos 7 dias da semana',
    triggers:['mobi','rollover'],
    evaluator: (s) => (s.stats?.mobiWeek7 || 0) >= 1 },
  { id:'s-pilula-perfeita', tier:'secreta', category:'secreta', hidden: true, name:'Pílula Perfeita',
    desc:'60 dias sem esquecer pílula',
    triggers:['pilula','rollover'],
    evaluator: (s) => (s.stats?.pilulaStreak || 0) >= 60 },
  { id:'s-floresta-plena', tier:'secreta', category:'secreta', hidden: true, name:'Cuidado impecável',
    desc:'4 cuidados principais (água, leitura, mobi, pílula) no ouro',
    triggers:['plant','rollover'],
    evaluator: (s) => {
      const plants = s.gamification?.plants || {};
      const keys = ['water','reading','mobi','pilula'];
      return keys.every(k => (plants[k]?.vit || 0) > 90);
    } }
];

/* ---------- Engine de Achievements ---------- */
let achievementQueue = [];
let isShowingAchievement = false;

async function checkAchievements(trigger = 'any') {
  if (!state) return;
  const unlocked = state.achievements?.unlocked || {};
  // 'startup' avalia TODAS as conquistas (catch-all pós-boot e pós-migração).
  const matchAll = trigger === 'startup';
  const candidates = ACHIEVEMENT_CATALOG.filter(a => {
    if (unlocked[a.id]) return false;
    if (matchAll) return true;
    if (!a.triggers.includes(trigger) && !a.triggers.includes('any')) return false;
    return true;
  });
  for (const a of candidates) {
    try {
      if (a.evaluator(state)) await unlockAchievement(a.id);
    } catch (e) { console.warn('[ach] evaluator threw', a.id, e); }
  }
}

async function unlockAchievement(id) {
  const ach = ACHIEVEMENT_CATALOG.find(a => a.id === id);
  if (!ach) return;
  const unlocked = { ...(state.achievements?.unlocked || {}) };
  if (unlocked[id]) return; // double-check
  const xp = TIER_META[ach.tier]?.xp || 0;
  unlocked[id] = { unlockedAt: Date.now(), seen: false, xpAwarded: xp, hidden: !!ach.hidden };
  const totalUnlocked = Object.keys(unlocked).length;
  state = await window.jardim.state.patch({
    achievements: { ...state.achievements, unlocked, totalUnlocked, lastCheckedAt: Date.now() },
    xp: (state.xp || 0) + xp
  });
  renderHeader(state);
  renderPlant(state);
  achievementQueue.push(ach);
  processAchievementQueue();
}

async function processAchievementQueue() {
  if (isShowingAchievement) return;
  if (achievementQueue.length === 0) return;
  // Não sobrepor modal crítico (remédio banner)
  if (remedioBannerActive) {
    setTimeout(processAchievementQueue, 1200);
    return;
  }
  isShowingAchievement = true;
  const ach = achievementQueue.shift();
  await showAchievementModal(ach);
  isShowingAchievement = false;
  setTimeout(processAchievementQueue, 200);
}

async function showAchievementModal(ach) {
  // Mini-toast no topo (não usa scrim — pra não atrapalhar outras modais)
  const meta = TIER_META[ach.tier] || TIER_META.bronze;
  const xp = meta.xp;
  let el = document.getElementById('achToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'achToast';
    el.className = 'ach-toast';
    document.body.appendChild(el);
  }
  el.innerHTML = `
    <div class="ach-toast-frame" style="background:${meta.color};"></div>
    <div class="ach-toast-body">
      <div class="ach-toast-hdr">${CAT_TEXTS.unlockHeader}</div>
      <div class="ach-toast-name">${ach.name}</div>
      <div class="ach-toast-desc">${ach.desc}</div>
      <div class="ach-toast-xp">+${xp} ${CAT_TEXTS.xpSuffix}</div>
    </div>
    <div class="ach-toast-sparkle">✦</div>
  `;
  playGentleChime();
  el.classList.add('show');
  // mark as seen depois de 600ms (deu tempo de ver)
  setTimeout(async () => {
    const u = { ...(state.achievements?.unlocked || {}) };
    if (u[ach.id]) {
      u[ach.id] = { ...u[ach.id], seen: true };
      state = await window.jardim.state.patch({
        achievements: { ...state.achievements, unlocked: u }
      });
    }
  }, 600);
  await new Promise(r => setTimeout(r, 1800));
  el.classList.remove('show');
  await new Promise(r => setTimeout(r, 350));
}

/* ---------- Jardim Vivo · plant vitality ---------- */
const PLANT_KEYS = ['water','reading','mobi','pilula'];
const PLANT_META = {
  water:    { emoji: '💧', name: 'água' },
  reading:  { emoji: '📖', name: 'leitura' },
  mobi:     { emoji: '🤸', name: 'mobi' },
  pilula:   { emoji: '💊', name: 'pílula' },
  caffeine: { emoji: '☕', name: 'café' }
};
const PLANT_MINI_KEYS = ['water','reading','mobi','pilula','caffeine'];

async function bumpPlantVit(key, delta, srcEl) {
  if (!state.gamification?.plants?.[key]) return;
  const plants = { ...state.gamification.plants };
  const p = { ...plants[key] };
  const newVit = Math.max(0, Math.min(100, (p.vit || 0) + delta));
  p.vit = newVit;
  p.lastUpdated = dayKey();
  if (newVit > 0) p.zeroVitStreak = 0;
  // Bloom: 100 vit e ≥7 dias consecutivos saudáveis (aproximação: vit >= 70)
  if (newVit >= 100 && (p.blooms || []).every(b => b.day !== dayKey())) {
    const golden = Math.random() < 0.05;
    p.blooms = [...(p.blooms || []), { day: dayKey(), golden }];
  }
  plants[key] = p;
  state = await window.jardim.state.patch({
    gamification: { ...state.gamification, plants }
  });
  await checkAchievements('plant');
}

// Calcula nº de dias entre 2 dayKeys (YYYY-MM-DD). Retorna 0 se same-day, negativo se invalido.
function daysBetween(fromKey, toKey) {
  if (!fromKey || !toKey) return 0;
  const f = new Date(fromKey + 'T12:00:00');
  const t = new Date(toKey + 'T12:00:00');
  return Math.round((t.getTime() - f.getTime()) / 86400000);
}

async function rolloverPlants() {
  if (!state.gamification) return;
  const today = dayKey();
  const yesterday = dayKeyOffset(-1);
  if (state.gamification.lastRolloverDay === today) return;
  // Gap-aware: calcula quantos dias se passaram desde o último rollover.
  // Cap em 30 dias pra evitar "punição catastrófica" após ausência muito longa (modo viagem).
  const gap = state.gamification.lastRolloverDay
    ? Math.min(30, Math.max(1, daysBetween(state.gamification.lastRolloverDay, today)))
    : 1;

  const plants = { ...state.gamification.plants };
  // Freeze automático no fluxo menstrual (verificado por-dia no loop gap-aware abaixo)
  const freezeYesterday = (state.cycle?.entries?.[yesterday]?.flow || 0) > 0;

  for (const key of PLANT_KEYS) {
    const p = { ...(plants[key] || { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 }) };
    // Gap-aware: aplica -10 por dia perdido (com freeze por dia menstruado).
    // Cap inicial 30 dias evita reset catastrófico em ausências longas.
    for (let i = gap; i >= 1; i--) {
      const checkDay = dayKeyOffset(-i);
      const wasFrozen = (state.cycle?.entries?.[checkDay]?.flow || 0) > 0;
      if (wasFrozen) continue;
      if (isWeekendKey(checkDay)) continue; // v1.5 · fim de semana não decai
      if (p.lastUpdated === checkDay) continue; // foi cuidada nesse dia
      p.vit = Math.max(0, (p.vit || 0) - 10);
      if (p.vit === 0) {
        p.zeroVitStreak = (p.zeroVitStreak || 0) + 1;
        if (p.zeroVitStreak >= 3) {
          p.stage = 1;
          p.vit = 30;
          p.zeroVitStreak = 0;
        }
      }
    }
    plants[key] = p;
  }

  // 5ª planta: caffeine (vit inversa).
  // Só atualiza se caffeine está ENABLED nas settings — senão fica congelada.
  // +10 se ontem ficou no limite (doses > 0 e ≤ dailyLimit).
  // -10 se ontem excedeu.
  // Sem mudança se ontem não bebeu nada.
  const caffeineCfg = state.negativeLimits?.caffeine;
  if (caffeineCfg && caffeineCfg.enabled) {
    const c = { ...(plants.caffeine || { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 }) };
    const yestEntries = caffeineCfg.log?.[yesterday] || [];
    const yestDoses = yestEntries.reduce((a, e) => a + (e.doses || 1), 0);
    if (yestDoses > 0 && yestDoses <= caffeineCfg.dailyLimit) {
      c.vit = Math.min(100, (c.vit || 0) + 10);
      c.lastUpdated = yesterday;
      if (c.vit >= 100 && (c.blooms || []).every(b => b.day !== today)) {
        // Bloom dourado a cada 7 dias dentro do limite (streakUnderLimit é multiplo de 7)
        const golden = (caffeineCfg.streakUnderLimit || 0) >= 7 && ((caffeineCfg.streakUnderLimit || 0) % 7 === 0);
        c.blooms = [...(c.blooms || []), { day: today, golden }];
      }
    } else if (yestDoses > caffeineCfg.dailyLimit) {
      c.vit = Math.max(0, (c.vit || 0) - 10);
    }
    plants.caffeine = c;
  }

  // streakHealthyDays — track dias com ≥3 plantas saudáveis (>70 vit)
  const healthyCount = PLANT_KEYS.filter(k => (plants[k]?.vit || 0) > 70).length;
  let streakHealthyDays = state.gamification.streakHealthyDays || 0;
  if (healthyCount >= 3) streakHealthyDays += 1;
  else streakHealthyDays = 0;

  // ===== PENALIDADES GENERALIZADAS ===== (v1.5 · reforçadas — Lucas quis "doer no XP")
  // (a) Inatividade: dia sem nenhuma ação registrada → -30 XP + risco de árvore tombada
  // (b) Meta de água não cumprida em dia COM ação → -15 XP
  // (c) Freeze menstrual E fim de semana sempre imunes (descanso não pesa)
  const actionDays = state.stats?.actionDays || [];
  const goalUnitsForXp = Math.ceil((state.water?.goalMl || 2000) / (state.water?.unitMl || 250));
  let inactiveStreak = state.gamification.inactivePenaltyDays || 0;
  let fallenTrees = state.gamification.fallenTrees || 0;
  let daysWithoutAction = 0;
  let xpPenalty = 0;
  for (let i = 1; i <= gap; i++) {
    const checkDay = dayKeyOffset(-i);
    const wasFrozen = (state.cycle?.entries?.[checkDay]?.flow || 0) > 0;
    if (wasFrozen) continue;
    if (isWeekendKey(checkDay)) continue; // v1.5 · fim de semana não pune
    const hadAction = actionDays.includes(checkDay);
    if (!hadAction) {
      daysWithoutAction++;
      xpPenalty += 30; // -30 XP por dia inativo (era 20)
    } else {
      // Dia com ação mas sem cumprir meta de água
      const units = state.water?.log?.[checkDay] || 0;
      if (units < goalUnitsForXp) xpPenalty += 15; // (era 10)
    }
  }
  if (daysWithoutAction > 0) {
    inactiveStreak += daysWithoutAction;
    const fallToAdd = Math.floor(daysWithoutAction / 2);
    if (fallToAdd > 0) {
      // V7.7 · Pomar (8) e Bosque (9) também sofrem árvores caídas, não só Floresta
      // No Pomar há 5 slots fixos, no Bosque 12. Floresta até 12 progressivo.
      const TOP = LEVELS.length - 1;
      const xpAboveFloresta = Math.max(0, state.xp - LEVELS[TOP][1]);
      const maxFloresta = (state.xp >= LEVELS[TOP][1])
        ? Math.max(1, Math.min(MAX_TREES, 1 + Math.floor(xpAboveFloresta / TREES_PER_XP)))
        : 0;
      const currentLevel = levelInfo(state.xp || 0).idx;
      let currentMax = 0;
      if (currentLevel === TOP) currentMax = maxFloresta;
      else if (currentLevel === TOP - 1) currentMax = 12;
      else if (currentLevel === TOP - 2) currentMax = 5;
      fallenTrees = Math.min(currentMax, fallenTrees + fallToAdd);
    }
  } else {
    inactiveStreak = 0;
    if (fallenTrees > 0) fallenTrees = Math.max(0, fallenTrees - 1);
  }

  // (v1.5) perda de gatas REMOVIDA junto com o sistema de animais.
  // Aplica penalidade de XP acumulada (cap proporcional, max 260/rollover pra não destruir)
  if (xpPenalty > 0) {
    const cappedPenalty = Math.min(260, xpPenalty);
    const newXp = Math.max(0, (state.xp || 0) - cappedPenalty);
    state = await window.jardim.state.patch({ xp: newXp });
  }

  const freezeAcc = (state.gamification.streakFreezeDays || 0) + (freezeYesterday ? 1 : 0);
  state = await window.jardim.state.patch({
    gamification: {
      ...state.gamification,
      plants,
      lastRolloverDay: today,
      streakFreezeDays: freezeAcc,
      streakHealthyDays,
      fallenTrees,
      inactivePenaltyDays: inactiveStreak,
      lastInactiveCheck: today
    }
  });
  await checkAchievements('rollover');
}

// V7.7 · Toast triste quando gata vai embora
/* ---------- Caffeine Limiter · rollover + bônus ---------- */
function getCoffeeCfg() {
  return state.negativeLimits?.caffeine || null;
}

function coffeeTodayDoses() {
  const cfg = getCoffeeCfg();
  if (!cfg) return 0;
  const entries = cfg.log?.[dayKey()] || [];
  return entries.reduce((a, e) => a + (e.doses || 1), 0);
}

async function rolloverNegativeLimits() {
  if (!state.negativeLimits) return;
  const today = dayKey();
  const cutoff = dayKeyOffset(-7);
  const updated = { ...state.negativeLimits };
  let anyChanged = false;

  for (const negKey of Object.keys(state.negativeLimits)) {
    const cfg = state.negativeLimits[negKey];
    if (!cfg || cfg.lastRolloverDay === today) continue;
    // Gap-aware: processa cada dia desde lastRolloverDay (cap 30 dias)
    const gap = cfg.lastRolloverDay
      ? Math.min(30, Math.max(1, daysBetween(cfg.lastRolloverDay, today)))
      : 1;

    let weeklyExceedDays = [...(cfg.weeklyExceedDays || [])];
    let streak = cfg.streakUnderLimit || 0;
    let best = cfg.bestStreak || 0;

    for (let i = gap; i >= 1; i--) {
      const checkDay = dayKeyOffset(-i);
      const entries = cfg.log?.[checkDay] || [];
      const dayDoses = entries.reduce((a, e) => a + (e.doses || 1), 0);
      if (dayDoses > 0 && dayDoses > cfg.dailyLimit) {
        weeklyExceedDays.push(checkDay);
        if (weeklyExceedDays.length >= 2) streak = 0;
      } else if (dayDoses > 0 && dayDoses <= cfg.dailyLimit) {
        streak += 1;
        if (streak > best) best = streak;
      }
    }

    weeklyExceedDays = weeklyExceedDays.filter(d => d > cutoff);

    updated[negKey] = {
      ...cfg,
      lastRolloverDay: today,
      weeklyExceedDays,
      streakUnderLimit: streak,
      bestStreak: best
    };
    anyChanged = true;
  }

  if (anyChanged) {
    state = await window.jardim.state.patch({ negativeLimits: updated });
    await checkAchievements('rollover');
  }
}

// Bônus +15 XP "Limite mantido" — concedido 1x/dia por negativeLimit dentro do seu limite.
// XP NUNCA é tirado depois (mesmo se passar limite no mesmo dia o XP fica).
async function awardNegLimitBonusIfEligible(negKey, srcEl) {
  const cfg = state.negativeLimits?.[negKey];
  if (!cfg || !cfg.enabled) return;
  const today = dayKey();
  if (cfg.bonusDate === today) return;
  const doses = negLimitTodayDoses(negKey);
  if (doses === 0 || doses > cfg.dailyLimit) return;
  state = await window.jardim.state.patch({
    negativeLimits: {
      ...state.negativeLimits,
      [negKey]: { ...cfg, bonusDate: today }
    }
  });
  await award(15, srcEl);
}
// Alias backward-compat
async function awardCoffeeBonusIfEligible(srcEl) { return awardNegLimitBonusIfEligible('caffeine', srcEl); }

/* ---------- Achievements UI · aba + showcase ---------- */

function openConquistas() {
  const unlocked = state.achievements?.unlocked || {};
  const totalUnlocked = Object.keys(unlocked).length;
  // Group by category
  const byCategory = {};
  for (const a of ACHIEVEMENT_CATALOG) {
    if (a.hidden && !unlocked[a.id]) continue; // secretas só aparecem se desbloqueadas
    const cat = a.category || 'outras';
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(a);
  }
  const secretCount = ACHIEVEMENT_CATALOG.filter(a => a.hidden && !unlocked[a.id]).length;

  const groupsHtml = Object.entries(byCategory).map(([cat, items]) => {
    return `<div class="ach-cat-title">${cat.charAt(0).toUpperCase() + cat.slice(1)}</div>
      <div class="ach-grid">
        ${items.map(a => {
          const u = unlocked[a.id];
          const locked = !u;
          const dateStr = u ? new Date(u.unlockedAt).toLocaleDateString('pt-BR') : '';
          return `
            <div class="ach-card ${locked ? 'locked' : ''}">
              <div class="ach-card-tier ${a.tier}"></div>
              <div class="ach-card-name">${locked ? '???' : a.name}</div>
              <div class="ach-card-desc">${locked ? CAT_TEXTS.lockedPlaceholder + ' · ' + a.desc : a.desc}</div>
              ${u ? `<div class="ach-card-date">Desbloqueada ${dateStr}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>`;
  }).join('');

  const html = totalUnlocked === 0 && secretCount === ACHIEVEMENT_CATALOG.filter(a => a.hidden).length
    ? `<div class="ach-empty">${CAT_TEXTS.emptyState}</div>${groupsHtml}`
    : groupsHtml + (secretCount > 0 ? `<div class="ach-secret-footer">${CAT_TEXTS.secretFooter(secretCount)}</div>` : '');

  openModal(html, `✦ ${CAT_TEXTS.tabTitle}`);
  // Mark all visible unlocked as seen
  setTimeout(async () => {
    const u = { ...(state.achievements?.unlocked || {}) };
    let changed = false;
    for (const id of Object.keys(u)) {
      if (!u[id].seen) { u[id] = { ...u[id], seen: true }; changed = true; }
    }
    if (changed) {
      state = await window.jardim.state.patch({
        achievements: { ...state.achievements, unlocked: u }
      });
      renderAchFooter();
    }
  }, 400);
}

function renderAchShowcase() {
  const el = $('achShowcase');
  if (!el) return;
  const unlocked = state.achievements?.unlocked || {};
  const items = Object.entries(unlocked)
    .map(([id, u]) => ({ id, ...u, ach: ACHIEVEMENT_CATALOG.find(a => a.id === id) }))
    .filter(x => x.ach)
    .sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0))
    .slice(0, 3);
  if (items.length === 0) { el.innerHTML = ''; return; }
  el.innerHTML = items.map(x => `
    <div class="ach-showcase-item" data-ach-id="${x.id}">
      <span class="ach-tier-dot ${x.ach.tier}"></span>
      ${x.ach.name}
    </div>
  `).join('');
  el.querySelectorAll('.ach-showcase-item').forEach(it => {
    it.addEventListener('click', openConquistas);
  });
}

function renderAchFooter() {
  const btn = $('footAchBtn');
  const count = $('footAchCount');
  if (!btn || !count) return;
  const unlocked = state.achievements?.unlocked || {};
  const total = Object.keys(unlocked).length;
  count.textContent = total;
  const hasNew = Object.values(unlocked).some(u => !u.seen);
  btn.classList.toggle('has-new', hasNew);
  // v1.5 · o badge do botão "Conquistas" no card também mostra o total (o antigo era de animais).
  const qc = $('questsCount');
  if (qc) qc.textContent = total;
}

/* ---------- Caffeine UI ---------- */
const COFFEE_TEXTS = {
  cardLabel: 'café',
  addBtn: '+ 1 dose',
  streakSuffix: 'no limite',
  warnText: 'Já no terceiro · vai com calma',
  overText: 'Passou do limite hoje',
  confirmTitle: 'Vixe maria',
  confirmBody: 'Sério, melhor parar.',
  confirmYes: 'Sim, registrar',
  confirmNo: 'Não, deixa',
  cutoffTip: (hour, sleep) => `Cafeína depois das ${hour}h pode atrapalhar dormir bem às ${sleep}h.`,
  bonusMsg: '☕ Limite mantido',
  weekSummary: (count, avg, limit) => `Esta semana: ${count} doses (média ${avg}/dia, limite ${limit})`
};

function negLimitTodayDoses(negKey) {
  const cfg = state.negativeLimits?.[negKey];
  if (!cfg) return 0;
  const entries = cfg.log?.[dayKey()] || [];
  return entries.reduce((a, e) => a + (e.doses || 1), 0);
}

function renderNegativeLimits() {
  const host = $('negativeLimitsHost');
  if (!host) return;
  const all = state.negativeLimits || {};
  const enabledKeys = Object.keys(all).filter(k => all[k].enabled);
  host.innerHTML = enabledKeys.map(k => `<section class="coffee-card" data-neg-key="${k}" id="negCard-${k}"></section>`).join('');
  enabledKeys.forEach(renderOneNegLimit);
}

function renderOneNegLimit(negKey) {
  const card = document.querySelector(`#negCard-${negKey}`);
  if (!card) return;
  const cfg = state.negativeLimits?.[negKey];
  if (!cfg || !cfg.enabled) { card.remove(); return; }
  const doses = negLimitTodayDoses(negKey);
  const limit = cfg.dailyLimit;
  const ratio = limit > 0 ? doses / limit : 0;
  card.classList.toggle('warn', ratio >= cfg.softWarnAt && ratio <= 1);
  card.classList.toggle('over', doses > limit);
  const expanded = card.classList.contains('expanded');
  const todayLog = cfg.log?.[dayKey()] || [];
  const streak = cfg.streakUnderLimit || 0;
  const streakHtml = streak > 0
    ? `<span class="coffee-streak-pill">🌱 ${streak}d ${COFFEE_TEXTS.streakSuffix}</span>`
    : '';

  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const key = dayKeyOffset(-i);
    const entries = cfg.log?.[key] || [];
    weekDays.push(entries.reduce((a, e) => a + (e.doses || 1), 0));
  }
  const weekTotal = weekDays.reduce((a, b) => a + b, 0);
  const weekAvg = (weekTotal / 7).toFixed(1);

  const nowHour = new Date().getHours();
  const showCutoffTip = expanded && nowHour >= cfg.cutoffHour && doses > 0;
  const sleepHour = (cfg.cutoffHour + 8) % 24;
  const unitLbl = cfg.unit || 'dose';

  card.innerHTML = `
    <div class="coffee-head" data-toggle-neg>
      <span class="coffee-emoji">${negKey === 'caffeine' ? ICN('coffee') : (cfg.icon || '•')}</span>
      <span class="coffee-label">${cfg.label || negKey}</span>
      <span class="coffee-count">${doses} / ${limit} ${unitLbl}${doses === 1 ? '' : 's'}</span>
      ${streakHtml}
      <span class="coffee-chevron">▼</span>
    </div>
    <div class="coffee-body">
      <div class="coffee-presets">
        ${(cfg.presets || []).map(p => `
          <button class="coffee-preset ${p.id === cfg.defaultPresetId ? 'default' : ''}" data-preset="${p.id}" type="button">
            ${p.label}${p.mg ? ` <span class="preset-mg">${p.mg}${unitLbl === 'min' ? 'min' : (unitLbl === 'colher' ? 'g' : 'mg')}</span>` : ''}
          </button>
        `).join('')}
      </div>
      <div class="coffee-log">
        ${todayLog.length === 0
          ? `<span class="time-empty" style="font-size:11px;color:var(--muted)">Sem ${unitLbl}s hoje</span>`
          : todayLog.map((e, i) => {
              const preset = (cfg.presets || []).find(p => p.id === e.preset);
              const lbl = preset ? preset.label : unitLbl;
              return `<span class="coffee-log-chip">${e.t} · ${lbl}<button class="coffee-log-chip-x" data-rm="${i}" type="button" aria-label="Remover">×</button></span>`;
            }).join('')}
      </div>
      ${showCutoffTip ? `<div class="coffee-banner cutoff">${COFFEE_TEXTS.cutoffTip(cfg.cutoffHour, sleepHour)}</div>` : ''}
      ${doses > limit ? `<div class="coffee-banner over">${COFFEE_TEXTS.overText}</div>` : ''}
      <div class="coffee-week-summary">${COFFEE_TEXTS.weekSummary(weekTotal, weekAvg, limit)}</div>
    </div>
  `;

  card.querySelector('[data-toggle-neg]').addEventListener('click', () => {
    card.classList.toggle('expanded');
  });

  card.querySelectorAll('.coffee-preset').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const presetId = btn.dataset.preset;
      await addNegLimitDose(negKey, presetId, btn);
    });
  });

  card.querySelectorAll('.coffee-log-chip-x').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.rm, 10);
      await removeNegLimitDose(negKey, idx);
    });
  });
}

// Backward-compat alias: usado em alguns lugares
function renderCoffee() { renderNegativeLimits(); }
function coffeeTodayDoses() { return negLimitTodayDoses('caffeine'); }

async function addNegLimitDose(negKey, presetId, srcEl) {
  const cfg = state.negativeLimits?.[negKey];
  if (!cfg) return;
  const preset = (cfg.presets || []).find(p => p.id === presetId) || cfg.presets[0];
  if (!preset) return;
  const doses = negLimitTodayDoses(negKey);
  const addDoses = preset.doses || 1;
  const newTotal = doses + addDoses;
  // Modal de confirmação só na primeira vez que ultrapassa hoje
  if (newTotal > cfg.dailyLimit && doses <= cfg.dailyLimit) {
    const ok = await negLimitConfirmExceed(cfg, newTotal, cfg.dailyLimit);
    if (!ok) return;
  }
  const today = dayKey();
  const now = new Date();
  const t = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  const log = { ...(cfg.log || {}) };
  log[today] = [...(log[today] || []), { t, preset: preset.id, doses: addDoses, mg: preset.mg || 0 }];
  state = await window.jardim.state.patch({
    negativeLimits: { ...state.negativeLimits, [negKey]: { ...cfg, log } }
  });
  await recordActionDay();
  // PENALIDADE: doses ACIMA do limite tiram XP — 15 por dose extra (v1.5 · era 10).
  if (newTotal > cfg.dailyLimit) {
    const extrasNow = newTotal - Math.max(cfg.dailyLimit, doses);
    if (extrasNow > 0) await penalize(extrasNow * 15, srcEl);
  } else {
    // Ainda dentro do limite: elegível pro bônus diário
    await awardNegLimitBonusIfEligible(negKey, srcEl);
  }
  await checkAchievements(negKey === 'caffeine' ? 'coffee' : 'neg');
  renderOneNegLimit(negKey);
  // Café proativo: o morcego avisa gentil ao chegar perto/no limite (sem culpa). Só café.
  if (negKey === 'caffeine' && cfg.enabled) {
    const lim = cfg.dailyLimit || 3;
    if (newTotal === lim - 1) setBatNudge({ mood: 'tranquila', text: 'Mais um café e passa do seu limite de hoje. 🫶', actions: [{ id: 'nudge-ok', label: 'Tá', icon: 'check', kind: 'ghost' }] });
    else if (newTotal === lim) setBatNudge({ mood: 'tranquila', text: 'Esse foi o último do seu limite — tá ótimo assim.', actions: [{ id: 'nudge-ok', label: 'Valeu', icon: 'check', kind: 'ghost' }] });
    // acima do limite já é tratado pelo humor murcha + "café demais hoje" na narrate.
  }
}

async function removeNegLimitDose(negKey, idx) {
  const cfg = state.negativeLimits?.[negKey];
  if (!cfg) return;
  const today = dayKey();
  const entries = [...(cfg.log?.[today] || [])];
  if (idx < 0 || idx >= entries.length) return;
  entries.splice(idx, 1);
  const log = { ...(cfg.log || {}) };
  log[today] = entries;
  state = await window.jardim.state.patch({
    negativeLimits: { ...state.negativeLimits, [negKey]: { ...cfg, log } }
  });
  renderOneNegLimit(negKey);
}

function negLimitConfirmExceed(cfg, next, limit) {
  return new Promise((resolve) => {
    const content = openModal(`
      <div class="pilula">
        <div class="pilula-icon">${cfg.icon || '⚠'}</div>
        <div class="pilula-title">${COFFEE_TEXTS.confirmTitle}</div>
        <div class="pilula-body">Passa pra ${next}/${limit} ${cfg.unit}${next === 1 ? '' : 's'}. ${COFFEE_TEXTS.confirmBody}</div>
        <div class="pilula-actions">
          <button class="b solid" id="cfYes" type="button">${COFFEE_TEXTS.confirmYes}</button>
          <button class="b ghost" id="cfNo" type="button">${COFFEE_TEXTS.confirmNo}</button>
        </div>
      </div>
    `, '');
    let resolved = false;
    const finish = (v) => { if (resolved) return; resolved = true; resolve(v); closeModal(); };
    content.querySelector('#cfYes').addEventListener('click', () => finish(true));
    content.querySelector('#cfNo').addEventListener('click', () => finish(false));
  });
}

/* ---------- Medication tracking ---------- */
async function recordMedicationTaken(srcEl) {
  const today = dayKey();
  const med = state.medication || { log: {}, streakDays: 0, bestStreak: 0, lastTakenDay: null };
  // Idempotente: se já tomou hoje, não dupla
  const todayEntries = med.log?.[today] || [];
  if (todayEntries.length > 0) {
    return; // já tomou
  }
  const now = new Date();
  const time = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  const yesterday = dayKeyOffset(-1);
  const continuing = med.lastTakenDay === yesterday;
  const newStreak = continuing ? (med.streakDays || 0) + 1 : 1;
  const best = Math.max(med.bestStreak || 0, newStreak);
  const log = { ...(med.log || {}) };
  log[today] = [...todayEntries, { time, srcReminderId: 'remedio' }];
  state = await window.jardim.state.patch({
    medication: {
      ...med,
      log,
      streakDays: newStreak,
      bestStreak: best,
      lastTakenDay: today
    }
  });
  await awardHabit('remedio', srcEl);
  await recordActionDay();
  celebrateCare('feed'); // tomou remédio → alimenta o morcego
  await checkAchievements('medication');
}

/* ---------- Stats helpers ---------- */
async function recordActionDay() {
  const today = dayKey();
  const days = state.stats?.actionDays || [];
  if (!days.includes(today)) {
    const next = [...days, today].slice(-365); // cap 365 dias
    state = await window.jardim.state.patch({
      stats: { ...state.stats, actionDays: next }
    });
  }
  // "Dias de cuidado" — contador que só cresce (independe do cap de 365 dos actionDays).
  await bumpCareDays();
}

// === UI · Modal de conquistas (Lucas V6) ===

// === Painel de Debug (Ctrl+Shift+D) — Lucas V6 ===
// Permite navegar todos os stages e ver animais sem mexer no XP real.
function _mjOpenDebugPanel() {
  if ($('mjDebugPanel')) { $('mjDebugPanel').remove(); return; }
  const stages = LEVELS.map((l, i) => `${i} · ${l[0]}`);
  const tods = ['day', 'dusk', 'night', 'dawn'];
  const li = levelInfo(state.xp || 0);
  const realSt = li.idx;
  const panel = document.createElement('div');
  panel.id = 'mjDebugPanel';
  panel.innerHTML = `
    <div class="mjd-head">
      <strong>🔧 Debug</strong>
      <span class="mjd-info">XP real: ${state.xp || 0} · stage real: ${realSt} (${LEVELS[realSt][0]})</span>
      <button class="mjd-close" type="button" title="fechar (Ctrl+Shift+D)">×</button>
    </div>
    <div class="mjd-body">
      <div class="mjd-row">
        <label>Stage:</label>
        <select id="mjdStage">${stages.map((s, i) => `<option value="${i}">${s}</option>`).join('')}</select>
      </div>
      <div class="mjd-row">
        <label>Árvores vivas (só stage 10):</label>
        <input type="range" id="mjdTrees" min="1" max="12" value="12">
        <span id="mjdTreesV">12</span>
      </div>
      <div class="mjd-row">
        <label>Caídas:</label>
        <input type="range" id="mjdFallen" min="0" max="12" value="0">
        <span id="mjdFallenV">0</span>
      </div>
      <div class="mjd-row">
        <label>TOD:</label>
        <select id="mjdTod"><option value="">(auto)</option>${tods.map(t => `<option value="${t}">${t}</option>`).join('')}</select>
      </div>
      <div class="mjd-row">
        <label>Vit médio (saúde):</label>
        <input type="range" id="mjdVit" min="0" max="100" value="100">
        <span id="mjdVitV">100</span>
      </div>
      <div class="mjd-row mjd-actions">
        <button class="b" id="mjdRestore" type="button">restaurar real</button>
        <button class="b" id="mjdRotate" type="button">girar hora ↻</button>
        <button class="b" id="mjdAudit" type="button">audit</button>
      </div>
      <div class="mjd-row mjd-actions" style="border-top:1px dashed var(--line,#e6d8d8);padding-top:8px">
        <span style="font-size:11px;color:#88806c;align-self:center;margin-right:auto">🦇 cuidado:</span>
        <button class="b" id="mjdFeed" type="button">comer 🍇</button>
        <button class="b" id="mjdPlay" type="button">brincar ↻</button>
        <button class="b" id="mjdSleep" type="button">dormir 💤</button>
        <button class="b" id="mjdRevive" type="button">reviver ✨</button>
      </div>
    </div>
  `;
  document.body.appendChild(panel);
  // Sync valores atuais (forçados ou reais)
  const st = window._mjDebugStage != null ? window._mjDebugStage : realSt;
  panel.querySelector('#mjdStage').value = st;
  if (window._mjDebugTrees != null) { panel.querySelector('#mjdTrees').value = window._mjDebugTrees; panel.querySelector('#mjdTreesV').textContent = window._mjDebugTrees; }
  if (window._mjDebugFallen != null) { panel.querySelector('#mjdFallen').value = window._mjDebugFallen; panel.querySelector('#mjdFallenV').textContent = window._mjDebugFallen; }
  if (window._mjDebugTod) panel.querySelector('#mjdTod').value = window._mjDebugTod;
  // Handlers
  const reRender = () => { try { renderPlant(state); } catch (e) { console.warn(e); } };
  panel.querySelector('#mjdStage').addEventListener('change', e => { window._mjDebugStage = +e.target.value; reRender(); });
  panel.querySelector('#mjdTrees').addEventListener('input', e => {
    window._mjDebugTrees = +e.target.value;
    panel.querySelector('#mjdTreesV').textContent = e.target.value;
    reRender();
  });
  panel.querySelector('#mjdFallen').addEventListener('input', e => {
    window._mjDebugFallen = +e.target.value;
    panel.querySelector('#mjdFallenV').textContent = e.target.value;
    reRender();
  });
  panel.querySelector('#mjdTod').addEventListener('change', e => { window._mjDebugTod = e.target.value || null; reRender(); });
  panel.querySelector('#mjdVit').addEventListener('input', e => {
    window._mjDebugVit = +e.target.value;
    panel.querySelector('#mjdVitV').textContent = e.target.value;
    reRender();
  });
  panel.querySelector('#mjdRestore').addEventListener('click', () => {
    window._mjDebugStage = null; window._mjDebugTrees = null; window._mjDebugFallen = null; window._mjDebugTod = null; window._mjDebugVit = null;
    reRender(); panel.remove(); _mjOpenDebugPanel();
  });
  panel.querySelector('#mjdRotate').addEventListener('click', () => {
    window._mjDebugHourOffset = (window._mjDebugHourOffset || 0) + 1;
    reRender();
  });
  panel.querySelector('#mjdAudit').addEventListener('click', () => {
    const li = levelInfo(state.xp || 0);
    const summary = {
      xp: state.xp || 0,
      stageReal: li.idx,
      stageOverride: window._mjDebugStage,
      treesOverride: window._mjDebugTrees,
      fallenOverride: window._mjDebugFallen,
      todOverride: window._mjDebugTod,
      careDays: state.gamification?.careDays || 0,
    };
    alert(JSON.stringify(summary, null, 2));
  });
  // v1.6 · testar as mecânicas de cuidado (Finch) na hora.
  panel.querySelector('#mjdFeed').addEventListener('click', () => { celebrateCare('feed'); playCreatureSound('talk'); });
  panel.querySelector('#mjdPlay').addEventListener('click', () => { celebrateCare('play'); playCreatureSound('talk'); });
  panel.querySelector('#mjdSleep').addEventListener('click', () => { restCreature(5000); });
  panel.querySelector('#mjdRevive').addEventListener('click', () => {
    // Força murcha, re-renderiza, e revive num toque simulado.
    window._mjDebugMood = 'murcha'; reRender();
    setTimeout(() => {
      window._mjDebugMood = null;
      _carePeekText = REVIVE_LINES[Math.floor(Math.random() * REVIVE_LINES.length)];
      _carePeekUntil = Date.now() + 4500; _lastCareTs = Date.now();
      const el = $('plant'); if (el) el.classList.remove('sleeping');
      playCareAnimation('revive'); playCreatureSound('talk'); reRender(); burstHearts();
    }, 700);
  });
  panel.querySelector('.mjd-close').addEventListener('click', () => panel.remove());
}

// === Som de unlock (Lucas V6) ===
// Achievement sound em build/audio/unlock.wav. Cria Audio novo a cada call
// pra permitir múltiplos toasts em cascata (debug "unlock all").
window._mjPlayUnlockSound = function () {
  try {
    const a = new Audio('../build/audio/unlock.wav');
    a.volume = 0.6;
    a.play().catch(() => {}); // silently ignore autoplay block etc
  } catch (e) {
    console.warn('unlock sound failed:', e);
  }
};

// === Toast de desbloqueio de animal (Lucas V6) ===
/* ---------- BLOCO · Pomodoro com background ---------- */
const BLOCO_DURATIONS = [
  { mins: 15, label: '15 min', xp: 30 },
  { mins: 25, label: '25 min', xp: 50 },
  { mins: 45, label: '45 min', xp: 80 }
];

let blocoState = null;
let blocoTimer = null;

function fmtMMSS(s) {
  return String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
}

function openBloco() {
  if (breakState) return; // mutex: enquanto break ativo, bloco bloqueado
  if (blocoState) {
    openBlocoRunner();
    return;
  }
  openBlocoPicker();
}

function openBlocoPicker() {
  let selIdx = 1;
  let customMins = null;
  const content = openModal(`
    <div class="bloco-runner">
      <div class="bloco-chips" id="bChips">
        ${BLOCO_DURATIONS.map((d, i) =>
          `<button class="bloco-chip ${i === selIdx ? 'sel' : ''}" data-i="${i}" type="button">${d.label}</button>`
        ).join('')}
      </div>
      <div class="time-custom">
        <span>ou digite</span>
        <input type="number" id="bCustom" min="1" max="180" placeholder="min" inputmode="numeric">
        <span>min</span>
      </div>
      <div class="bloco-phase">Foco</div>
      <div class="bloco-time" id="bTime">${String(BLOCO_DURATIONS[selIdx].mins).padStart(2,'0')}:00</div>
      <div class="mobi-actions">
        <button class="b solid" id="bStart" type="button">Começar</button>
      </div>
      <div class="bloco-xp" id="bXp">+${BLOCO_DURATIONS[selIdx].xp} xp ao concluir</div>
    </div>
  `, '▶ Bloco de foco');

  const chips = content.querySelectorAll('.bloco-chip');
  const customInput = content.querySelector('#bCustom');
  function updateDisplay() {
    const mins = customMins || BLOCO_DURATIONS[selIdx].mins;
    const xp = customMins ? customMins * 2 : BLOCO_DURATIONS[selIdx].xp;
    content.querySelector('#bTime').textContent = String(mins).padStart(2,'0') + ':00';
    content.querySelector('#bXp').textContent = `+${xp} xp ao concluir`;
  }
  chips.forEach(c => c.addEventListener('click', e => {
    selIdx = +e.currentTarget.dataset.i;
    customMins = null; customInput.value = '';
    chips.forEach(x => x.classList.toggle('sel', +x.dataset.i === selIdx));
    updateDisplay();
  }));
  customInput.addEventListener('input', () => {
    const v = parseInt(customInput.value, 10);
    customMins = (v >= 1 && v <= 180) ? v : null;
    if (customMins) chips.forEach(x => x.classList.remove('sel'));
    updateDisplay();
  });

  content.querySelector('#bStart').addEventListener('click', () => {
    const dur = customMins ? { mins: customMins, label: customMins + ' min', xp: customMins * 2 } : BLOCO_DURATIONS[selIdx];
    blocoState = {
      durIdx: customMins ? -1 : selIdx,
      dur,
      secsLeft: dur.mins * 60,
      totalSecs: dur.mins * 60,
      running: true
    };
    startBlocoTimer();
    openBlocoRunner();
    renderBlocoCard();
  });
}

function openBlocoRunner() {
  if (!blocoState) { openBlocoPicker(); return; }
  const content = openModal(`
    <div class="bloco-runner">
      <div class="bloco-phase" id="bPhase">${blocoState.running ? 'Foco' : 'Pausado'}</div>
      <div class="bloco-time" id="bTime">${fmtMMSS(blocoState.secsLeft)}</div>
      <div class="mobi-actions">
        <button class="b solid" id="bPause" type="button">${blocoState.running ? 'Pausar' : 'Continuar'}</button>
        <button class="b ghost" id="bHide" type="button">Ocultar (segue rodando)</button>
        <button class="b ghost" id="bCancel" type="button">Cancelar</button>
      </div>
      <div class="bloco-xp">+${blocoState.dur.xp} xp ao concluir</div>
    </div>
  `, '▶ Bloco em andamento');

  content.querySelector('#bPause').addEventListener('click', () => {
    blocoState.running = !blocoState.running;
    content.querySelector('#bPause').textContent = blocoState.running ? 'Pausar' : 'Continuar';
    content.querySelector('#bPhase').textContent = blocoState.running ? 'Foco' : 'Pausado';
    renderBlocoCard();
  });
  content.querySelector('#bHide').addEventListener('click', () => closeModal());
  content.querySelector('#bCancel').addEventListener('click', () => {
    if (!confirm('Cancelar o bloco? Você perde o xp do ciclo.')) return;
    cancelBloco();
    closeModal();
  });
}

function startBlocoTimer() {
  if (blocoTimer) clearInterval(blocoTimer);
  blocoTimer = setInterval(tickBloco, 1000);
  ensureMiniTick();
}

async function tickBloco() {
  if (!blocoState) { clearInterval(blocoTimer); blocoTimer = null; return; }
  if (!blocoState.running) return;
  blocoState.secsLeft--;
  if (blocoState.secsLeft <= 0) {
    await finishBloco();
    return;
  }
  renderBlocoCard();
  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) {
    const t = scrim.querySelector('#bTime');
    if (t) t.textContent = fmtMMSS(blocoState.secsLeft);
  }
}

async function finishBloco() {
  const dur = blocoState.dur;
  clearInterval(blocoTimer); blocoTimer = null;
  blocoState = null;
  ensureMiniTick();
  // Stats antes de qualquer await pra evitar race
  state = await window.jardim.state.patch({
    stats: {
      ...state.stats,
      blocoCount: (state.stats?.blocoCount || 0) + 1,
      blocoMinutes: (state.stats?.blocoMinutes || 0) + dur.mins
    }
  });
  window.jardim.notify('🎉 Bloco concluído', `+${dur.xp} xp pro seu cuidado.`);

  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) {
    const content = scrim.querySelector('.scrim-content');
    if (content) {
      content.innerHTML = `
        <div class="pilula">
          <div class="pilula-icon">🎉</div>
          <div class="pilula-title">Ciclo concluído</div>
          <div class="pilula-body">${dur.mins} min de foco · +${dur.xp} xp · respira fundo antes do próximo.</div>
          <div class="pilula-actions"><button class="b solid" id="bFinish" type="button">Obrigada</button></div>
        </div>
      `;
      const btn = content.querySelector('#bFinish');
      await awardHabit('foco', btn);
      btn.addEventListener('click', closeModal);
    } else {
      await awardHabit('foco');
    }
  } else {
    await awardHabit('foco');
  }
  await recordActionDay();
  await checkAchievements('bloco');
  renderBlocoCard();
  // Depois do foco, o morcego comemora e sugere descansar a vista (liga na pausa/descanso).
  celebrateCare('play');
  setBatNudge({ mood: 'radiante', text: 'Mandou bem no foco! Bora descansar a vista 20s?',
    actions: [{ id: 'break-go', label: 'Bora', icon: 'clock', kind: 'solid' }, { id: 'nudge-ok', label: 'Agora não', icon: 'x', kind: 'ghost' }] }, 15000);
}

function cancelBloco() {
  if (blocoTimer) { clearInterval(blocoTimer); blocoTimer = null; }
  blocoState = null;
  renderBlocoCard();
  ensureMiniTick();
}

function renderBlocoCard() {
  const card = $('cardBloco');
  if (!card) return;
  if (!blocoState) {
    card.innerHTML = `
      <div class="actioncard-emoji">▶</div>
      <div class="actioncard-body">
        <div class="actioncard-title">Começar um bloco</div>
        <div class="actioncard-sub">25 min de foco · +50 xp ao concluir</div>
      </div>
    `;
    card.classList.remove('running');
  } else {
    const pct = ((blocoState.totalSecs - blocoState.secsLeft) / blocoState.totalSecs) * 100;
    card.innerHTML = `
      <div class="actioncard-emoji">${blocoState.running ? '⏱' : '⏸'}</div>
      <div class="actioncard-body">
        <div class="actioncard-title">${blocoState.running ? 'Bloco em andamento' : 'Bloco pausado'}</div>
        <div class="actioncard-sub">${fmtMMSS(blocoState.secsLeft)} restantes · clique pra abrir</div>
        <div class="bloco-bar"><div class="bloco-bar-fill" style="width:${pct}%"></div></div>
      </div>
    `;
    card.classList.add('running');
  }
  // Toggle mutex visual no actionrow
  const row = $('actionRowBloco');
  if (row) row.classList.toggle('bloco-running', !!blocoState);
}

/* ---------- BREAK · Tempo livre 🍃 (sem XP, mutex com bloco) ----------
 * Strings editáveis em BREAK_TEXTS pra ficar fácil substituir via export do review HTML.
 * 5 dicas 20-20-20 rotativas (1/min) — Companheiro pattern.
 * Sem XP no finish — recovery não vira hábito gamificado (Forest, Berridge).
 */
const BREAK_DURATIONS = [
  { mins: 5,  label: '5 min' },
  { mins: 10, label: '10 min' },
  { mins: 15, label: '15 min' }
];
const BREAK_TEXTS = {
  pickerTitle: '🍃 Tempo livre',
  runnerTitle: '🍃 Descansando',
  phasePicker: 'Escolhe a duração',
  phaseRunning: 'Descanso',
  startBtn: 'Começar',
  backToWorkBtn: 'Voltar pro trabalho ✓',
  hideBtn: 'Ocultar (segue rodando)',
  cancelBtn: 'Cancelar',
  notifTitle: '🍃 Tempo livre acabou',
  notifBody: 'Vamos voltar?'
};
const BREAK_TIPS = [
  'Olha 6m longe por 20s · descansa a vista.',
  'Endireita a coluna · ombros pra trás.',
  'Bebe água · o cérebro agradece.',
  'Abre a janela · luz natural por 30s.',
  'Gira o pescoço devagar · 3x cada lado.'
];

let breakState = null;
let breakTimer = null;
let breakTipIdx = 0;
let breakTipTimer = null;

function openBreak() {
  if (blocoState) return; // mutex: enquanto bloco ativo, break bloqueado
  if (breakState) {
    openBreakRunner();
    return;
  }
  openBreakPicker();
}

function openBreakPicker() {
  let selIdx = 0;
  let customMins = null;
  const tipsHTML = `<div class="break-tip" id="bkTip">${BREAK_TIPS[breakTipIdx]}</div>`;
  const content = openModal(`
    <div class="bloco-runner">
      <div class="bloco-chips" id="bkChips">
        ${BREAK_DURATIONS.map((d, i) =>
          `<button class="bloco-chip ${i === selIdx ? 'sel' : ''}" data-i="${i}" type="button">${d.label}</button>`
        ).join('')}
      </div>
      <div class="time-custom">
        <span>ou digite</span>
        <input type="number" id="bkCustom" min="1" max="120" placeholder="min" inputmode="numeric">
        <span>min</span>
      </div>
      <div class="bloco-phase">${BREAK_TEXTS.phasePicker}</div>
      <div class="bloco-time" id="bkTime">${String(BREAK_DURATIONS[selIdx].mins).padStart(2,'0')}:00</div>
      <div class="mobi-actions">
        <button class="b solid" id="bkStart" type="button">${BREAK_TEXTS.startBtn}</button>
      </div>
      ${tipsHTML}
    </div>
  `, BREAK_TEXTS.pickerTitle);

  const chips = content.querySelectorAll('.bloco-chip');
  const customInput = content.querySelector('#bkCustom');
  function updateTime() {
    const mins = customMins || BREAK_DURATIONS[selIdx].mins;
    content.querySelector('#bkTime').textContent = String(mins).padStart(2,'0') + ':00';
  }
  chips.forEach(c => c.addEventListener('click', e => {
    selIdx = +e.currentTarget.dataset.i;
    customMins = null; customInput.value = '';
    chips.forEach(x => x.classList.toggle('sel', +x.dataset.i === selIdx));
    updateTime();
  }));
  customInput.addEventListener('input', () => {
    const v = parseInt(customInput.value, 10);
    customMins = (v >= 1 && v <= 120) ? v : null;
    if (customMins) chips.forEach(x => x.classList.remove('sel'));
    updateTime();
  });

  content.querySelector('#bkStart').addEventListener('click', async () => {
    const dur = customMins ? { mins: customMins, label: customMins + ' min' } : BREAK_DURATIONS[selIdx];
    breakState = {
      durIdx: customMins ? -1 : selIdx,
      dur,
      secsLeft: dur.mins * 60,
      totalSecs: dur.mins * 60,
      startTs: Date.now()
    };
    // persist
    state = await window.jardim.state.patch({
      activeBreak: { startTs: breakState.startTs, durationMin: dur.mins }
    });
    startBreakTimer();
    openBreakRunner();
    renderBreakCard();
  });
}

function openBreakRunner() {
  if (!breakState) { openBreakPicker(); return; }
  const content = openModal(`
    <div class="bloco-runner">
      <div class="bloco-phase">${BREAK_TEXTS.phaseRunning}</div>
      <div class="bloco-time" id="bkTime">${fmtMMSS(breakState.secsLeft)}</div>
      <div class="mobi-actions">
        <button class="b solid" id="bkBack" type="button">${BREAK_TEXTS.backToWorkBtn}</button>
        <button class="b ghost" id="bkHide" type="button">${BREAK_TEXTS.hideBtn}</button>
      </div>
      <div class="break-tip" id="bkTip">${BREAK_TIPS[breakTipIdx]}</div>
    </div>
  `, BREAK_TEXTS.runnerTitle);

  // "voltar pro trabalho" = finalizar antes do tempo (sem som, sem notif — escolha consciente)
  content.querySelector('#bkBack').addEventListener('click', () => {
    cancelBreak();
    closeModal();
  });
  content.querySelector('#bkHide').addEventListener('click', () => closeModal());
}

function startBreakTimer() {
  if (breakTimer) clearInterval(breakTimer);
  breakTimer = setInterval(tickBreak, 1000);
  // rotaciona dica a cada 60s
  if (breakTipTimer) clearInterval(breakTipTimer);
  breakTipTimer = setInterval(rotateBreakTip, 60 * 1000);
  ensureMiniTick();
}

function rotateBreakTip() {
  breakTipIdx = (breakTipIdx + 1) % BREAK_TIPS.length;
  const el = document.getElementById('bkTip');
  if (el) {
    el.style.opacity = '0';
    setTimeout(() => {
      el.textContent = BREAK_TIPS[breakTipIdx];
      el.style.opacity = '';
    }, 200);
  }
}

async function tickBreak() {
  if (!breakState) { clearInterval(breakTimer); breakTimer = null; return; }
  breakState.secsLeft--;
  if (breakState.secsLeft <= 0) {
    await finishBreak();
    return;
  }
  renderBreakCard();
  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) {
    const t = scrim.querySelector('#bkTime');
    if (t) t.textContent = fmtMMSS(breakState.secsLeft);
  }
}

async function finishBreak() {
  clearInterval(breakTimer); breakTimer = null;
  if (breakTipTimer) { clearInterval(breakTipTimer); breakTipTimer = null; }
  breakState = null;
  state = await window.jardim.state.patch({ activeBreak: null });
  ensureMiniTick();
  playBreakEndChime();
  window.jardim.notify(BREAK_TEXTS.notifTitle, BREAK_TEXTS.notifBody);
  // Sem modal celebratório, sem XP — recovery não vira evento de conquista
  const scrim = $('scrim');
  if (scrim && !scrim.classList.contains('hidden')) closeModal();
  renderBreakCard();
  restCreature(5000); // descansou os olhos → o morcego cochila junto (cabeça pra baixo + Zzz)
}

async function cancelBreak() {
  if (breakTimer) { clearInterval(breakTimer); breakTimer = null; }
  if (breakTipTimer) { clearInterval(breakTipTimer); breakTipTimer = null; }
  breakState = null;
  state = await window.jardim.state.patch({ activeBreak: null });
  renderBreakCard();
  ensureMiniTick();
}

function renderBreakCard() {
  const card = $('cardBreak');
  if (!card) return;
  if (!breakState) {
    card.innerHTML = `<div class="actioncard-emoji icn-sleep" id="cardBreakEmoji"></div>`;
    card.classList.remove('running');
  } else {
    card.innerHTML = `
      <div class="actioncard-emoji" id="cardBreakEmoji">${fmtMMSS(breakState.secsLeft)}</div>
    `;
    card.classList.add('running');
  }
  // Toggle mutex visual no actionrow
  const row = $('actionRowBloco');
  if (row) row.classList.toggle('break-running', !!breakState);
}

async function restoreBreakFromState(s) {
  if (!s || !s.activeBreak) return;
  const { startTs, durationMin } = s.activeBreak;
  if (!startTs || !durationMin) return;
  const elapsed = (Date.now() - startTs) / 1000;
  const total = durationMin * 60;
  const remaining = Math.max(0, total - elapsed);
  if (remaining <= 0) {
    // expired — limpa silenciosamente. State local atualizado pra evitar stale.
    state = await window.jardim.state.patch({ activeBreak: null });
    return;
  }
  breakState = {
    durIdx: BREAK_DURATIONS.findIndex(d => d.mins === durationMin),
    dur: BREAK_DURATIONS.find(d => d.mins === durationMin) || { mins: durationMin, label: durationMin + ' min' },
    secsLeft: Math.round(remaining),
    totalSecs: total,
    startTs
  };
  startBreakTimer();
  renderBreakCard();
}

/* ---------- SETTINGS ---------- */
const REMINDER_LABELS_SHORT = {
  carregar_dia: '🌅 Carregar o dia',
  agua: '💧 Água',
  remedio: '💊 Remédio',
  leitura: '📖 Leitura',
  mobi: '🤸 Mobilidade',
  atencao: '🧘 Atenção (olhos)'
};

async function openSettings() {
  const prevScroll = ($('scrimPanel')?.dataset.modal === 'settings') ? $('scrimPanel').scrollTop : 0;
  const { reminders } = await window.jardim.reminders.get();
  const behavior = await window.jardim.behavior.get();
  const userDataPath = await window.jardim.app.userDataPath();
  const ver = await window.jardim.app.version();

  const nowHHMM = (() => {
    const d = new Date();
    return String(d.getHours()).padStart(2,'0') + ':' + String(Math.floor(d.getMinutes() / 5) * 5).padStart(2,'0');
  })();

  const snoozedUntil = (await window.jardim.reminders.get()).runtime?.snoozedUntil || 0;
  const isSnoozed = snoozedUntil && Date.now() < snoozedUntil;
  const snoozedTxt = isSnoozed
    ? `Pausado por mais ${Math.ceil((snoozedUntil - Date.now()) / 60000)} min`
    : 'Lembretes rodando normalmente';

  const remindersHTML = REMINDER_ORDER.map(id => {
    const r = reminders[id];
    if (!r) return '';
    const chips = (r.times || []).length
      ? r.times.map(t => `<span class="time-chip">${t}<button class="time-chip-x" data-rem="${id}" data-time="${t}" type="button">×</button></span>`).join('')
      : '<span class="time-empty">Sem horários · adiciona abaixo</span>';
    return `
      <div class="set-rem">
        <div class="set-rem-head">
          <button class="ritem-toggle" data-rem-toggle="${id}" aria-label="Ligar/desligar"></button>
          <div class="set-rem-name">${REMINDER_LABELS_SHORT[id] || r.label}</div>
        </div>
        <div class="time-chips">${chips}</div>
        <div class="time-add">
          <input type="time" id="addTime_${id}" value="${nowHHMM}">
          <button data-add="${id}" type="button">+</button>
        </div>
      </div>
    `;
  }).join('');

  const content = openModal(`
    <div class="set-group">
      <div class="set-group-head">Lembretes · horários</div>
      ${remindersHTML}
    </div>

    <div class="set-group">
      <div class="set-group-head">💧 Água · meta e recipiente</div>
      <div class="set-row">
        <div class="set-row-label">Recipiente</div>
        <div class="chips" id="waterModeChips">
          ${['cup','bottle'].map(m => `<button class="chip ${(state.water?.mode||'cup')===m?'sel':''}" data-mode="${m}" type="button">${m==='cup'?'Copo':'Garrafa'}</button>`).join('')}
        </div>
      </div>
      <div class="set-row">
        <div class="set-row-label">Tamanho do ${state.water?.mode==='bottle'?'garrafa':'copo'} (ml)</div>
        <div class="chips" id="waterUnitChips">
          ${(state.water?.mode==='bottle' ? [500,750,1000,1500] : [200,250,300,500]).map(n => `<button class="chip ${(state.water?.unitMl||(state.water?.mode==='bottle'?750:250))===n?'sel':''}" data-unit="${n}" type="button">${n}ml</button>`).join('')}
        </div>
      </div>
      <div class="set-row">
        <div class="set-row-label">Meta diária (ml)</div>
        <div class="chips" id="waterGoalChips">
          ${[1500,2000,2500,3000].map(n => `<button class="chip ${(state.water?.goalMl||2000)===n?'sel':''}" data-goal="${n}" type="button">${n}ml</button>`).join('')}
        </div>
      </div>
      <div class="set-row-hint" style="margin-top:0">
        ${(() => { const c = getWaterCfg(); return `= ${c.goalUnits} ${c.mode==='bottle'?(c.goalUnits===1?'garrafa':'garrafas'):(c.goalUnits===1?'copo':'copos')} de ${c.unitMl}ml · +30xp bônus ao bater a meta`; })()}
      </div>
      <div class="set-row">
        <div class="set-row-label">Intervalo entre lembretes</div>
        <div class="chips" id="waterIntervalChips">
          ${[60,90,120].map(n => `<button class="chip ${(state.water?.intervalMins||90)===n?'sel':''}" data-int="${n}" type="button">${n}min</button>`).join('')}
        </div>
      </div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Abrir o widget na hora da água</div>
          <div class="set-row-hint">Traz pra frente, pisca e destaca o card</div>
        </div>
        <button class="ritem-toggle ${state.criticalReminders?.agua !== false ? 'on' : ''}" id="critAguaToggle" type="button" aria-label="Ligar/desligar"></button>
      </div>
      <div class="set-row-hint" style="margin-top:6px">
        Horários gerados automaticamente · começam às ${state.water?.startHHMM || '09:00'}
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">🔔 Alerta sonoro</div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Tocar som suave nos lembretes críticos</div>
          <div class="set-row-hint">Um dueto curto de sino · água e remédio</div>
        </div>
        <button class="ritem-toggle ${state.criticalReminders?.sound !== false ? 'on' : ''}" id="critSoundToggle" type="button" aria-label="Ligar/desligar"></button>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">💊 Remédio · destaque</div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Abrir o widget na hora do remédio</div>
          <div class="set-row-hint">Traz pra frente, pisca e mostra um banner grande</div>
        </div>
        <button class="ritem-toggle ${state.criticalReminders?.remedio !== false ? 'on' : ''}" id="critRemedioToggle" type="button" aria-label="Ligar/desligar"></button>
      </div>
      <div class="set-row-hint" style="margin-top:6px">Configure os horários do remédio na seção 'Lembretes · horários' acima.</div>
    </div>

    <div class="set-group">
      <div class="set-group-head">📖 Leitura · meta diária</div>
      <div class="set-row">
        <div class="set-row-label">Minutos por dia</div>
        <div class="chips" id="readGoalChips">
          ${[10,15,20,30].map(n => `<button class="chip ${(state.reading?.goalMins||15)===n?'sel':''}" data-rgoal="${n}" type="button">${n}min</button>`).join('')}
        </div>
      </div>
      <div class="set-row-hint" style="margin-top:6px">+20 xp ao bater a meta uma vez no dia · cada minuto lido vale 1 xp</div>
    </div>

    <div class="set-group">
      <div class="set-group-head">🌸 Diário do ciclo</div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Mostrar card do ciclo</div>
          <div class="set-row-hint">${state.cycle?.enabled !== false ? 'Visível no fim da home' : 'Desativado'}</div>
        </div>
        <button class="ritem-toggle ${state.cycle?.enabled !== false ? 'on' : ''}" id="cycleToggle" type="button" aria-label="Ligar/desligar"></button>
      </div>
      <div class="set-row">
        <div class="set-row-label">Tipo de DIU (ajuda nos alertas)</div>
        <select id="iudTypeSel">
          <option value="" ${!state.cycle?.iudType ? 'selected' : ''}>Prefere não dizer</option>
          <option value="hormonal" ${state.cycle?.iudType === 'hormonal' ? 'selected' : ''}>Hormonal (Mirena/Kyleena)</option>
          <option value="copper" ${state.cycle?.iudType === 'copper' ? 'selected' : ''}>Cobre</option>
          <option value="none" ${state.cycle?.iudType === 'none' ? 'selected' : ''}>Sem DIU</option>
        </select>
      </div>
      <div class="set-row-hint" style="margin-top:6px">
        Os dados ficam só no teu computador · nenhum servidor · nenhum compartilhamento.
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">Pausar lembretes</div>
      <div class="set-snooze-status">${snoozedTxt}</div>
      <div class="set-snooze-row">
        ${isSnoozed
          ? '<button class="b solid" id="snzUnsnooze" type="button">▶ Reativar agora</button>'
          : `<button class="b ghost" id="snz30" type="button">30 min</button>
             <button class="b ghost" id="snz2h" type="button">2 horas</button>
             <button class="b ghost" id="snzNight" type="button">Até 20h</button>`}
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">Comportamento</div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Abrir ao iniciar Windows</div>
          <div class="set-row-hint">${behavior.autostart ? 'Ativado' : 'Desativado · ela precisa abrir manualmente'}</div>
        </div>
        <button class="ritem-toggle" id="autostartToggle" aria-label="Ligar/desligar"></button>
      </div>
      <div class="set-row">
        <div>
          <div class="set-row-label">Ao fechar a janela</div>
          <div class="set-row-hint">${behavior.closeBehavior === 'quit' ? 'Sai do app · lembretes param' : 'Só esconde · lembretes seguem rodando'}</div>
        </div>
        <select id="closeBehaviorSel">
          <option value="hide" ${behavior.closeBehavior !== 'quit' ? 'selected' : ''}>Esconder</option>
          <option value="quit" ${behavior.closeBehavior === 'quit' ? 'selected' : ''}>Sair</option>
        </select>
      </div>
    </div>

    ${(() => {
      const negLimits = state.negativeLimits || {};
      const keys = Object.keys(negLimits);
      if (keys.length === 0) return '';
      return `<div class="set-group">
        <div class="set-group-head">Limites e moderação</div>
        ${keys.map(k => {
          const lim = negLimits[k];
          return `<div class="set-rem" data-neg-key="${k}">
            <div class="set-rem-head">
              <div class="set-rem-name">${lim.icon || ''} ${lim.label || k}</div>
              <button class="ritem-toggle ${lim.enabled ? 'on' : ''}" data-neg-toggle="${k}" type="button" aria-label="Ligar/desligar"></button>
            </div>
            <div class="set-row">
              <div>
                <div class="set-row-label">Limite por dia</div>
                <div class="set-row-hint">Unidade: ${lim.unit || 'dose'}</div>
              </div>
              <input type="number" min="1" max="20" step="1" value="${lim.dailyLimit || 3}" data-neg-limit="${k}" style="width:60px;text-align:center">
            </div>
            <div class="set-row">
              <div>
                <div class="set-row-label">Cutoff (após esta hora avisa)</div>
                <div class="set-row-hint">8h antes de dormir bem</div>
              </div>
              <input type="number" min="0" max="23" step="1" value="${lim.cutoffHour ?? 14}" data-neg-cutoff="${k}" style="width:60px;text-align:center">
            </div>
            ${(lim.streakUnderLimit || 0) > 0 ? `<div class="set-row"><div class="set-row-hint">🌱 ${lim.streakUnderLimit} dias no limite · melhor: ${lim.bestStreak || 0}</div></div>` : ''}
          </div>`;
        }).join('')}
      </div>`;
    })()}

    <div class="set-group">
      <div class="set-group-head">Módulos</div>
      <div class="set-row" style="justify-content:space-between;align-items:center">
        <span>💰 Finanças</span>
        <button class="b ${state.finEnabled ? 'solid' : 'ghost'}" id="modFinToggle" type="button">${state.finEnabled ? 'Ligado' : 'Desligado'}</button>
      </div>
      <div class="set-row-hint" style="text-align:center;font-size:10.5px">Controle de contas + banco automático (Pluggy). Vem desligado — ligue quando for usar.</div>
      <div class="set-row"><button class="b ghost" id="modFinGuide" type="button" style="flex:1">📖 Abrir guia de configuração</button></div>
    </div>

    <div class="set-group">
      <div class="set-group-head">Dados e janela</div>
      <div class="set-row" style="gap:6px">
        <button class="b ghost" id="btnExportData" type="button" style="flex:1">📤 Exportar dados</button>
        <button class="b ghost" id="btnImportData" type="button" style="flex:1">📥 Importar backup</button>
      </div>
      <div class="set-row" style="flex-direction:column;align-items:stretch;gap:4px;margin-top:-4px">
        <div class="set-row-hint" style="text-align:center;font-size:10.5px">Salva tudo em JSON · use pra mudar de PC ou backup manual</div>
      </div>
      <div class="set-row">
        <button class="b ghost" id="btnResetWindow" type="button" style="flex:1">Resetar tamanho e posição da janela</button>
      </div>
      <div class="set-row">
        <button class="b ghost" id="btnClearHist" type="button" style="flex:1">Limpar histórico de prioridades</button>
      </div>
      <div class="set-row" style="flex-direction:column;align-items:stretch;gap:4px">
        <button class="b danger" id="btnResetAll" type="button">⚠ Começar do zero (apaga tudo)</button>
        <div class="set-row-hint" style="text-align:center">Remove xp, prioridades, livros, notas, ciclo, água, leitura · não pode ser desfeito.</div>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">Sincronizar com o celular (beta)</div>
      <div class="set-row" style="flex-direction:column;align-items:stretch;gap:8px">
        <span class="set-row-hint" style="text-align:left">Cola o token (PAT) do <b>meu-cuidado-sync</b>. Ele conecta o Meu Treino do celular ao card de treino aqui. Fica só neste computador.</span>
        <input id="syncPatInput" type="password" placeholder="github_pat_… (cola aqui)" value="" autocomplete="off" style="width:100%;box-sizing:border-box">
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="b ghost" id="syncTestBtn" type="button">Testar</button>
          <button class="b solid" id="syncSaveBtn" type="button">Salvar token</button>
        </div>
        <span class="set-row-hint" id="syncStatus" style="text-align:center">${(state.sync && state.sync.pat) ? 'Token salvo ✓' : 'Sem token ainda.'}</span>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-head">Configurações avançadas</div>
      <div class="set-row" style="justify-content:space-between;align-items:center">
        <span>Modo desenvolvedor (debug)</span>
        <button class="b ${state.debugEnabled ? 'solid' : 'ghost'}" id="advDebugToggle" type="button">${state.debugEnabled ? 'Ligado' : 'Desligado'}</button>
      </div>
      <div class="set-row-hint" style="text-align:center;font-size:10.5px">Mostra opções de teste (simular alertas, notificações, XP…) pra validar o app.</div>
    </div>

    ${window._mjIsDev ? `
    <div class="set-group">
      <div class="set-group-head">debug</div>
      <div class="set-row" style="gap:6px;justify-content:flex-start;flex-wrap:wrap">
        <button class="b ghost" id="dbgAddXp" type="button">+50 xp</button>
        <button class="b ghost" id="dbgAddBigXp" type="button">+1000 xp</button>
        <button class="b ghost" id="dbgNotify" type="button">testar notif</button>
        <button class="b ghost" id="dbgWater" type="button">simular alerta água</button>
        <button class="b ghost" id="dbgRemedio" type="button">simular alerta remédio</button>
        <button class="b ghost" id="dbgLeitura" type="button">simular leitura</button>
        <button class="b ghost" id="dbgMobi" type="button">simular mobilidade</button>
        <button class="b ghost" id="dbgAtencao" type="button">simular olhar longe</button>
        <button class="b ghost" id="dbgCarregar" type="button">simular carregar o dia</button>
        <button class="b ghost" id="dbgFoco" type="button">simular foco</button>
        <button class="b ghost" id="dbgFechar" type="button">simular fechar o dia</button>
        <button class="b ghost" id="dbgMiniAlert" type="button">testar alerta no mini (2,5s)</button>
        <button class="b ghost" id="dbgRemedio1min" type="button">notificar remédio em 1 min</button>
        <button class="b ghost" id="dbgAgua1min" type="button">notificar água em 1 min</button>
        <button class="b ghost" id="dbgEvolve" type="button">+200 xp (evoluir)</button>
        <button class="b ghost" id="dbgSound" type="button">testar som</button>
      </div>
    </div>` : ''}

    <div class="set-info">
      Meu Cuidado v${ver}
      <span>${userDataPath}</span>
    </div>
  `, '⚙ Ajustes', { modalKey: 'settings' });

  if (prevScroll > 0) {
    requestAnimationFrame(() => { $('scrimPanel').scrollTop = prevScroll; });
  }

  // sync (PAT) — conecta o card de treino ao Meu Treino do celular
  {
    const syncSave = $('syncSaveBtn');
    if (syncSave) syncSave.addEventListener('click', async () => {
      const inp = $('syncPatInput'); const v = (inp?.value || '').trim();
      const stEl = $('syncStatus');
      if (v.length < 20) { if (stEl) stEl.textContent = 'Token inválido — cola o github_pat_ completo.'; return; }
      state = await window.jardim.state.patch({ sync: { owner: 'lucasrobertoooo', repo: 'meu-cuidado-sync', pat: v } });
      if (inp) inp.value = '';
      if (stEl) stEl.textContent = 'Token salvo ✓ — publicando…';
      try { const r = await window.jardim.sync.testPublish(); if (stEl) stEl.textContent = (r && r.ok && r.cfg) ? 'Conectado ✓' : 'Salvo, mas sem publicar.'; } catch (e) { if (stEl) stEl.textContent = 'Salvo (erro ao publicar).'; }
      try { renderTreino(); } catch (e) {}
    });
    const syncTest = $('syncTestBtn');
    if (syncTest) syncTest.addEventListener('click', async () => {
      const stEl = $('syncStatus');
      try { const r = await window.jardim.sync.testPublish(); if (stEl) stEl.textContent = (r && r.ok && r.cfg) ? 'Conectado ✓ (snapshot enviado)' : 'Sem token/config ainda.'; } catch (e) { if (stEl) stEl.textContent = 'Erro ao testar.'; }
      try { renderTreino(); } catch (e) {}
    });
  }

  // toggles dos reminders
  content.querySelectorAll('[data-rem-toggle]').forEach(btn => {
    const id = btn.dataset.remToggle;
    if (reminders[id]?.enabled) btn.classList.add('on');
    btn.addEventListener('click', async () => {
      await window.jardim.reminders.toggle(id);
      flashSaved();
      await openSettings();
    });
  });

  // remover horário
  content.querySelectorAll('.time-chip-x').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.rem;
      const t = e.currentTarget.dataset.time;
      const r = reminders[id];
      const newTimes = (r.times || []).filter(x => x !== t);
      await window.jardim.reminders.setTimes(id, newTimes);
      flashSaved();
      await openSettings();
    });
  });

  // adicionar horário
  content.querySelectorAll('[data-add]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.add;
      const input = content.querySelector(`#addTime_${id}`);
      const t = input.value;
      if (!t || !/^\d{2}:\d{2}$/.test(t)) {
        alert('Hora inválida · usa HH:MM');
        return;
      }
      const r = reminders[id];
      const cur = r.times || [];
      if (cur.includes(t)) {
        alert(`${t} já está na lista`);
        return;
      }
      const newTimes = [...cur, t].sort();
      await window.jardim.reminders.setTimes(id, newTimes);
      flashSaved();
      await openSettings();
    });
  });

  // água: modo + unidade + meta + intervalo (regera times do reminder agua)
  async function applyWaterChange(patch) {
    const w = { ...(state.water || {}), ...patch };
    // ao trocar modo, reseta unitMl pro default daquele modo se não foi passado
    if ('mode' in patch && !('unitMl' in patch)) {
      w.unitMl = patch.mode === 'bottle' ? 750 : 250;
    }
    state = await window.jardim.state.patch({ water: w });
    const cfg = getWaterCfg();
    const times = genWaterTimes(w.startHHMM || '09:00', w.intervalMins || 90, cfg.goalUnits);
    await window.jardim.reminders.setTimes('agua', times);
    renderWater();
    flashSaved();
    await openSettings();
  }
  content.querySelectorAll('#waterModeChips .chip').forEach(b => {
    b.addEventListener('click', () => applyWaterChange({ mode: b.dataset.mode }));
  });
  content.querySelectorAll('#waterUnitChips .chip').forEach(b => {
    b.addEventListener('click', () => applyWaterChange({ unitMl: +b.dataset.unit }));
  });
  content.querySelectorAll('#waterGoalChips .chip').forEach(b => {
    b.addEventListener('click', () => applyWaterChange({ goalMl: +b.dataset.goal }));
  });
  content.querySelectorAll('#waterIntervalChips .chip').forEach(b => {
    b.addEventListener('click', () => applyWaterChange({ intervalMins: +b.dataset.int }));
  });
  const critA = content.querySelector('#critAguaToggle');
  if (critA) critA.addEventListener('click', async () => {
    const cr = { ...(state.criticalReminders || { agua: true, remedio: true }) };
    cr.agua = !(state.criticalReminders?.agua !== false);
    state = await window.jardim.state.patch({ criticalReminders: cr });
    flashSaved();
    await openSettings();
  });
  const critR = content.querySelector('#critRemedioToggle');
  if (critR) critR.addEventListener('click', async () => {
    const cr = { ...(state.criticalReminders || { agua: true, remedio: true }) };
    cr.remedio = !(state.criticalReminders?.remedio !== false);
    state = await window.jardim.state.patch({ criticalReminders: cr });
    flashSaved();
    await openSettings();
  });
  const critSnd = content.querySelector('#critSoundToggle');
  if (critSnd) critSnd.addEventListener('click', async () => {
    const cr = { ...(state.criticalReminders || { agua: true, remedio: true, sound: true }) };
    cr.sound = !(state.criticalReminders?.sound !== false);
    state = await window.jardim.state.patch({ criticalReminders: cr });
    flashSaved();
    await openSettings();
    if (cr.sound) playGentleChime();
  });

  // leitura: meta diária
  content.querySelectorAll('#readGoalChips .chip').forEach(b => {
    b.addEventListener('click', async () => {
      const r = { ...(state.reading || { goalMins: 15, log: {}, bonusDate: null }), goalMins: +b.dataset.rgoal };
      state = await window.jardim.state.patch({ reading: r });
      renderReading();
      flashSaved();
      await openSettings();
    });
  });

  // ciclo: toggle enabled + tipo DIU
  const cycleTogBtn = content.querySelector('#cycleToggle');
  if (cycleTogBtn) cycleTogBtn.addEventListener('click', async () => {
    const c = { ...(state.cycle || {}), enabled: !(state.cycle?.enabled !== false) };
    state = await window.jardim.state.patch({ cycle: c });
    renderCycle();
    flashSaved();
    await openSettings();
  });
  const iudSel = content.querySelector('#iudTypeSel');
  if (iudSel) iudSel.addEventListener('change', async (e) => {
    const c = { ...(state.cycle || {}), iudType: e.target.value || null };
    state = await window.jardim.state.patch({ cycle: c });
    renderCycle();
    flashSaved();
  });

  // snooze controls
  const snz30 = content.querySelector('#snz30');
  const snz2h = content.querySelector('#snz2h');
  const snzNight = content.querySelector('#snzNight');
  const snzUnsnz = content.querySelector('#snzUnsnooze');
  if (snz30) snz30.addEventListener('click', async () => { await window.jardim.reminders.snoozeAll(30); await openSettings(); });
  if (snz2h) snz2h.addEventListener('click', async () => { await window.jardim.reminders.snoozeAll(120); await openSettings(); });
  if (snzNight) snzNight.addEventListener('click', async () => { await window.jardim.reminders.snoozeUntilTonight(); await openSettings(); });
  if (snzUnsnz) snzUnsnz.addEventListener('click', async () => { await window.jardim.reminders.snoozeAll(0); await openSettings(); });

  // autostart
  const autostartBtn = content.querySelector('#autostartToggle');
  if (behavior.autostart) autostartBtn.classList.add('on');
  autostartBtn.addEventListener('click', async () => {
    await window.jardim.behavior.set({ autostart: !behavior.autostart });
    await openSettings();
  });

  // close behavior
  content.querySelector('#closeBehaviorSel').addEventListener('change', async (e) => {
    await window.jardim.behavior.set({ closeBehavior: e.target.value });
    flashSaved();
  });

  // clear history
  content.querySelector('#btnClearHist').addEventListener('click', async () => {
    if (!confirm('Apagar todo o histórico de prioridades concluídas?')) return;
    await window.jardim.data.clearHistory();
    await refreshAll();
    alert('Histórico apagado.');
  });

  // reset all
  // [SAFE-SAVE-2026-07-02] o main agora abre dialog nativo confiavel; confirm() aqui e defesa em profundidade
  // (nao remover, mesmo redundante · em frameless+sandbox o confirm pode passar silencioso, mas se passar
  // o dialog nativo pega. E se o confirm funcionar, cancela sem sequer chamar o main).
  content.querySelector('#btnResetAll').addEventListener('click', async () => {
    if (!confirm('Começar do zero? Isso apaga TUDO: xp, prioridades, livros, notas, ciclo, água, leitura, identidade. Não pode ser desfeito.')) return;
    if (!confirm('Tem certeza? Última chance.')) return;
    const r = await window.jardim.data.resetAll();
    if (!r || !r.ok) return; // cancelado no dialog nativo ou saveState falhou · nao fazer refresh
    closeModal();
    await refreshAll();
  });

  // reset window
  const resetWinBtn = content.querySelector('#btnResetWindow');
  if (resetWinBtn) resetWinBtn.addEventListener('click', async () => {
    await window.jardim.win.resetSize();
    flashSaved();
  });

  // Configurações avançadas: liga/desliga o modo debug (mostra as opções de teste).
  const advDbg = content.querySelector('#advDebugToggle');
  if (advDbg) advDbg.addEventListener('click', async () => {
    const on = !state.debugEnabled;
    state = await window.jardim.state.patch({ debugEnabled: on });
    window._mjIsDev = on; // efeito imediato; persiste via debugEnabled no próximo boot
    await openSettings(); // re-renderiza pra mostrar/esconder a seção debug
  });

  // Módulos: ligar/desligar Finanças + abrir guia
  const modFin = content.querySelector('#modFinToggle');
  if (modFin) modFin.addEventListener('click', async () => {
    state = await window.jardim.state.patch({ finEnabled: !state.finEnabled });
    renderFinanceiro();
    await openSettings();
  });
  const modGuide = content.querySelector('#modFinGuide');
  if (modGuide) modGuide.addEventListener('click', () => { try { window.jardim.app.openGuide(); } catch (e) {} });

  // export/import dados
  const expBtn = content.querySelector('#btnExportData');
  if (expBtn) expBtn.addEventListener('click', async () => {
    const r = await window.jardim.data.export();
    if (r.ok) {
      flashSaved();
    } else if (r.reason && r.reason !== 'cancelled') {
      alert('Falha ao exportar: ' + r.reason);
    }
  });
  const impBtn = content.querySelector('#btnImportData');
  if (impBtn) impBtn.addEventListener('click', async () => {
    if (!confirm('Importar um backup vai SUBSTITUIR os dados atuais.\nTudo de agora (xp, conquistas, ciclo, etc.) será sobrescrito pelo conteúdo do arquivo.\nUm backup de segurança é salvo automaticamente antes.\n\nContinuar?')) return;
    const r = await window.jardim.data.import();
    if (r.ok) {
      alert('Importado! O app vai reiniciar pra carregar os dados.');
      await window.jardim.app.relaunch();
    } else if (r.reason && r.reason !== 'cancelled') {
      alert('Falha ao importar: ' + r.reason);
    }
  });

  // negativeLimits — toggles + inputs
  content.querySelectorAll('[data-neg-toggle]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const k = btn.dataset.negToggle;
      const cur = state.negativeLimits?.[k];
      if (!cur) return;
      state = await window.jardim.state.patch({
        negativeLimits: { ...state.negativeLimits, [k]: { ...cur, enabled: !cur.enabled } }
      });
      flashSaved();
      renderCoffee();
      await openSettings();
    });
  });
  content.querySelectorAll('[data-neg-limit]').forEach(inp => {
    inp.addEventListener('change', async (e) => {
      const k = inp.dataset.negLimit;
      const cur = state.negativeLimits?.[k];
      if (!cur) return;
      const v = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || cur.dailyLimit));
      state = await window.jardim.state.patch({
        negativeLimits: { ...state.negativeLimits, [k]: { ...cur, dailyLimit: v } }
      });
      flashSaved();
      renderCoffee();
    });
  });
  content.querySelectorAll('[data-neg-cutoff]').forEach(inp => {
    inp.addEventListener('change', async (e) => {
      const k = inp.dataset.negCutoff;
      const cur = state.negativeLimits?.[k];
      if (!cur) return;
      const v = Math.max(0, Math.min(23, parseInt(e.target.value, 10) || cur.cutoffHour));
      state = await window.jardim.state.patch({
        negativeLimits: { ...state.negativeLimits, [k]: { ...cur, cutoffHour: v } }
      });
      flashSaved();
      renderCoffee();
    });
  });

  // debug
  // debug só existe em DEV (bloco não é renderizado em produção) — guard nos handlers.
  if (window._mjIsDev) {
    content.querySelector('#dbgAddXp')?.addEventListener('click', async (e) => { await award(50, e.currentTarget); });
    content.querySelector('#dbgAddBigXp')?.addEventListener('click', async (e) => { await award(1000, e.currentTarget); });
    content.querySelector('#dbgNotify')?.addEventListener('click', () => {
      window.jardim.notify('Meu Cuidado', 'Notificação de teste funcionando.');
    });
    content.querySelector('#dbgWater')?.addEventListener('click', async () => {
      closeModal();
      await window.jardim.reminders.fireNow('agua');
    });
    content.querySelector('#dbgRemedio')?.addEventListener('click', async () => {
      closeModal();
      await window.jardim.reminders.fireNow('remedio');
    });
    content.querySelector('#dbgLeitura')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('leitura'); });
    content.querySelector('#dbgMobi')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('mobi'); });
    content.querySelector('#dbgAtencao')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('atencao'); });
    content.querySelector('#dbgCarregar')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('carregar_dia'); });
    content.querySelector('#dbgFoco')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('foco'); });
    content.querySelector('#dbgFechar')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.fireNow('fechar_dia'); });
    content.querySelector('#dbgMiniAlert')?.addEventListener('click', async () => {
      // vai pro mini e dispara um alerta CRÍTICO (água) em 2,5s → pra ver o app abrir e focar na fala.
      // (leitura/mobi/etc só pulsam a bolha — dispare pelo Settings pra ver o badge.)
      closeModal();
      await window.jardim.win.setMode('mini'); await applyMiniMode('mini');
      setTimeout(() => { window.jardim.reminders.fireNow('agua'); }, 2500);
    });
    // Agenda uma NOTIFICAÇÃO REAL do sistema em 1 min (main process) — dá tempo de minimizar
    // pro mini e ver a notificação do Windows + o app abrir. Testa o caminho real de notificação.
    content.querySelector('#dbgRemedio1min')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.testIn('remedio', 60); });
    content.querySelector('#dbgAgua1min')?.addEventListener('click', async () => { closeModal(); await window.jardim.reminders.testIn('agua', 60); });
    content.querySelector('#dbgEvolve')?.addEventListener('click', async (e) => { await award(200, e.currentTarget); });
    content.querySelector('#dbgSound')?.addEventListener('click', () => {
      playGentleChime();
    });
  }
}

/* ---------- Treino (espelho do Meu Treino via sync) ---------- */
// Concluir um treino no dia dá XP pra criatura (1×/dia, fora do contador de dia-redondo).
async function awardTreinoOnce() {
  const today = dayKey();
  if (state.treinoXpDate === today) return; // já premiou hoje
  state = await window.jardim.state.patch({ treinoXpDate: today });
  await award(TREINO_XP, null);
  try { window.jardim.notify('Treino concluído! 💪', 'Sua criatura ganhou força com você.'); } catch (e) {}
}
async function renderTreino() {
  const card = $('treinoCard'); if (!card) return;
  let st = null;
  try { st = await window.jardim.sync.getTreinoStatus(); } catch (e) {}
  if (!st || !st.name) { card.style.display = 'none'; card.innerHTML = ''; return; }
  const today = new Date().toLocaleDateString('sv-SE');
  const fresh = st.ts && (new Date(st.ts).toLocaleDateString('sv-SE') === today);
  const done = fresh && !!st.doneToday;
  if (done) { try { await awardTreinoOnce(); } catch (e) {} }
  card.style.display = '';
  card.innerHTML = `
    <div class="card-head">
      <span class="label">${ICN('activity')} Treino de hoje</span>
      ${done ? `<span class="card-sub tr-done">${ICN('check')} feito</span>` : ''}
    </div>
    <button class="tr-open ${done ? 'is-done' : ''}" id="trOpen" type="button">
      <div class="tr-open-body">
        <div class="tr-open-title">${escapeHtml(st.name)}</div>
        <div class="tr-open-sub">${escapeHtml(st.focus || '')}</div>
      </div>
      <span class="tr-open-cta">${done ? 'ver' : 'treinar'}</span>
    </button>`;
  const b = card.querySelector('#trOpen');
  if (b) b.addEventListener('click', () => { try { window.jardim.sync.openTreino(); } catch (e) {} });
}

/* ---------- Boot ---------- */
let state = null;

async function refreshAll() {
  state = await window.jardim.state.get();
  renderHeader(state);
  renderPlant(state);
  renderCarregar();
  renderWater();
  renderTreino();
  renderNegativeLimits();
  renderReading();
  renderNotes();
  renderCycle();
  renderSkincare();
  renderFinanceiro();
  renderBreakCard();
  renderAchShowcase();
  renderAchFooter();
  await renderReminders();
  await renderPrioridades();
  await refreshSpeechAsync();
}

/* ---------- v1.5 · Drag da janela por JS ----------
 * O -webkit-app-region: drag NÃO move a janela de forma confiável em frameless (testado quebrado
 * no Mac). Aqui movemos a janela via IPC por deltas de mouse. Handles: header (.bar-drag) e a
 * bolha do mini. Distingue toque (abre) de arraste (move) por limiar de movimento. */
let _dragActive = false, _dragStartX = 0, _dragStartY = 0, _dragMoved = false, _dragTap = null;
function _initWindowDrag() {
  window.addEventListener('mousemove', (e) => {
    if (!_dragActive) return;
    if (Math.abs(e.screenX - _dragStartX) > 2 || Math.abs(e.screenY - _dragStartY) > 2) _dragMoved = true;
    window.jardim.win.dragMove();
  });
  const end = () => {
    if (!_dragActive) return;
    _dragActive = false;
    window.jardim.win.dragEnd();
    const tap = _dragTap, moved = _dragMoved; _dragTap = null;
    if (!moved && typeof tap === 'function') tap();
  };
  window.addEventListener('mouseup', end);
  window.addEventListener('mouseleave', end);
}
function makeWindowDraggable(handle, onTap) {
  if (!handle) return;
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    _dragActive = true; _dragMoved = false;
    _dragStartX = e.screenX; _dragStartY = e.screenY;
    _dragTap = onTap || null;
    // offset da pegada dentro da janela (frameless: content top-left = janela top-left).
    window.jardim.win.dragStart(e.clientX, e.clientY);
    e.preventDefault();
  });
}
async function expandFromMini() {
  await window.jardim.win.setMode('normal');
  await applyMiniMode('normal');
}

async function init() {
  // v1.5 · drag por JS (não confiar no app-region) — em TODAS as plataformas.
  document.body.classList.add('jsdrag');
  _initWindowDrag();
  // Skincare: fechar os scrims (picker/info)
  const _skinClose = (id) => { const sc = document.getElementById(id); if (!sc) return; sc.querySelector('.sc-scrim-x').onclick = () => sc.classList.remove('show'); sc.addEventListener('click', (e) => { if (e.target === sc) sc.classList.remove('show'); }); };
  _skinClose('skinPickScrim'); _skinClose('skinInfoScrim');
  // Financeiro: navegação/fechar do overlay + editor
  { const g = (id) => document.getElementById(id);
    if (g('finPrev')) g('finPrev').onclick = () => { _finMonth = finShift(finMonth(), -1); renderFinFull(); };
    if (g('finNext')) g('finNext').onclick = () => { _finMonth = finShift(finMonth(), 1); renderFinFull(); };
    if (g('finClose')) g('finClose').onclick = () => { _finMonth = _finNow(); closeFinFull(); renderFinanceiro(); };
    if (g('finEdCancel')) g('finEdCancel').onclick = closeFinEditor;
    if (g('finEdClose')) g('finEdClose').onclick = closeFinEditor;
    if (g('finEdSave')) g('finEdSave').onclick = saveFinEditor;
    if (g('finEdDel')) g('finEdDel').onclick = delFinEditor;
    const fe = g('finEditor'); if (fe) fe.addEventListener('click', (e) => { if (e.target === fe) closeFinEditor(); }); }
  // Pluggy: quando o main sincroniza o banco, relê o estado e re-renderiza
  try { if (window.jardim.pluggy && window.jardim.pluggy.onChanged) window.jardim.pluggy.onChanged(async () => {
    try { state = await window.jardim.state.get(); renderFinanceiro(); const ff = document.getElementById('finFull'); if (ff && ff.classList.contains('show')) renderFinFull(); } catch (e) {}
  }); } catch (e) {}
  _skinClose('extratoScrim');
  // v1.5 · preenche os ícones inline estáticos (header, cards de ação) — troca os emojis
  applyStaticIcons();
  // Unlock Web Audio no primeiro gesture (autoplay policy)
  const audioUnlocker = () => { unlockAudioContext(); };
  document.addEventListener('click', audioUnlocker, { once: true, capture: true });
  document.addEventListener('keydown', audioUnlocker, { once: true, capture: true });

  // Check-ins vindos do celular (inbox) → aplica pelo caminho real
  try { if (window.jardim.sync && window.jardim.sync.onInbox) window.jardim.sync.onInbox(_handleInboxBatch); } catch (_) {}

  // Registra cedo pra capturar reminder:fired mesmo se chegar antes do refreshAll
  window.jardim.reminders.onFired(async ({ id }) => {
    // v1.5 · QUALQUER lembrete (água/remédio/leitura/mobi/atenção) → o personagem passa a PEDIR
    // aquele cuidado na fala. Antes só água/remédio faziam algo; agora todos aparecem.
    playGentleChime();
    const inMini = document.body.classList.contains('mini');
    _speechSnoozeUntil = 0; // um lembrete novo cancela a soneca anterior
    if (_snoozeTimer) { clearTimeout(_snoozeTimer); _snoozeTimer = null; }
    // No MINI: alertas CRÍTICOS (água/remédio) abrem o app e focam na fala; os demais só pulsam
    // a bolha + badge (ela abre no tempo dela). Fora do mini, a fala aparece pra todos.
    if (inMini) {
      pulseMiniBubble();
      if (_isCriticalReminder(id)) { await expandFromMini(); }
      else { const badge = $('miniBadge'); if (badge) badge.classList.add('show'); }
    }
    await refreshSpeechAsync();
    // Alertas fortes de água/remédio continuam (banner/flash) pra não passar batido.
    if (id === 'agua') {
      const card = $('waterCard');
      if (card) {
        card.classList.remove('water-alert');
        void card.offsetWidth;
        card.classList.add('water-alert');
        if (!inMini && !remedioBannerActive) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (id === 'remedio') {
      showRemedioBanner();
    }
  });

  greet();
  startGreetTicker();
  state = await window.jardim.state.get();
  // (v1.5) sistema de gatos/animais REMOVIDO — era do jardim, sem lugar visual no companheiro morcego.
  await carryForwardPriorities();
  await restoreBreakFromState(state);
  // rolloverPlants e rolloverNegativeLimits chamam checkAchievements('rollover') internamente
  // SÓ se houve mudança (lastRolloverDay diferente). Em dias subsequentes sem mudança,
  // o startup check abaixo garante que conquistas pré-existentes ainda sejam pegas.
  await rolloverPlants();
  await rolloverNegativeLimits();
  await refreshAll();
  // V8.3+V8.5 · Restaura alertas de remédio/água pendentes
  try {
    const remedioPending = await _getPendingReminderKeys('remedio');
    if (remedioPending.length > 0 && !remedioBannerActive) {
      // V8.5 · Se está em mini, expande pra normal antes de mostrar
      if (document.body.classList.contains('mini')) {
        await window.jardim.win.setMode('normal');
        await applyMiniMode('normal');
      }
      showRemedioBanner();
    }
    const aguaPending = await _getPendingReminderKeys('agua');
    if (aguaPending.length > 0) {
      const card = $('waterCard');
      if (card) card.classList.add('water-alert');
    }
  } catch (e) { console.warn('restore pending alerts failed:', e); }
  maybePromptCurrentForm(); // pede nome da forma atual (ovo ou a que ela já está), uma vez
  // Startup check unificado: cobre gaps pós-migração v1→v2 quando rolloverX já rodou hoje.
  await checkAchievements('startup');
  const v = await window.jardim.app.version();
  $('footVersion').textContent = `v${v} · feito com cuidado`;
  const hv = $('headerVer');
  if (hv) hv.textContent = `v${v}`;

  $('btnSettings').addEventListener('click', openSettings);

  const initialMode = await window.jardim.win.getMode();
  await applyMiniMode(initialMode);
  $('btnMini').addEventListener('click', async () => {
    const next = document.body.classList.contains('mini') ? 'normal' : 'mini';
    await window.jardim.win.setMode(next);
    await applyMiniMode(next);
  });
  // Botão de conquistas no card jardim (Lucas V6)
  // v1.5 · "Conquistas" no card agora abre as CONQUISTAS de verdade (antes abria o modal de animais).
  const questsBtn = $('questsBtn');
  if (questsBtn) questsBtn.addEventListener('click', openConquistas);
  // V8.2 · Detecta se é build de produção (esconde debug) ANTES de registrar atalho
  try {
    const packaged = await window.jardim.app.isPackaged();
    window._mjIsDev = !packaged || !!state.debugEnabled; // dev OU "config. avançadas" ligado
  } catch (e) {
    window._mjIsDev = true; // assume dev se IPC falhar
  }
  // Atalho Ctrl+Shift+D pra abrir painel debug · só em DEV
  if (window._mjIsDev) {
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        _mjOpenDebugPanel();
      }
    });
  }
  // v1.5 · clique na bolha = abre (expande pro normal).
  // v1.5 · header e bolha são handles de DRAG por JS (toque abre / arraste move).
  makeWindowDraggable(document.querySelector('.bar-drag'));
  makeWindowDraggable($('miniBubble'), expandFromMini);
  $('miniClose').addEventListener('click', (e) => { e.stopPropagation(); window.jardim.win.close(); });
  $('btnPin').addEventListener('click', async () => {
    if (document.body.classList.contains('mini')) return;
    const cur = await window.jardim.win.getAlwaysOnTop();
    await window.jardim.win.setAlwaysOnTop(!cur);
    applyPinVisual(!cur);
  });
  $('btnClose').addEventListener('click', () => window.jardim.win.close());
  window.jardim.win.onModeChanged((mode) => applyMiniMode(mode));

  // v1.5 · botões da FALA do personagem (feito / fazer depois etc.)
  const speechActs = $('speechActions');
  if (speechActs) speechActs.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const LATER = ['agua-later', 'rem-later', 'leitura-later', 'mobi-later', 'atencao-later', 'carregar-later', 'foco-later', 'fechar-later'];
    const isDepois = LATER.includes(act);
    // Reação + som imediatos: "depois" = ele RECLAMA (grunhido evil1/evil2); feito/bora = fala normal.
    if (isDepois) { reactBlob('grumble'); playCreatureSound('complain'); }
    else { reactBlob(act === 'dismiss' || act === 'pilula-next' ? 'nod' : 'perk'); playCreatureSound('talk'); }

    if (act === 'agua-ok') {
      // NÃO auto-marca (no modo garrafa isso infla o registro). Dispensa o pedido e leva
      // pro card de água pra ela marcar no lugar certo quando/à medida que beber.
      await dismissReminder('agua');
      await refreshAll();
      const card = $('waterCard');
      if (card) {
        card.classList.remove('water-alert'); void card.offsetWidth; card.classList.add('water-alert');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    else if (act === 'water-go') {
      // #1 — convite/imploração de água do início do dia: leva pro card de água.
      const card = $('waterCard');
      if (card) {
        card.classList.remove('water-alert'); void card.offsetWidth; card.classList.add('water-alert');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    else if (act === 'med-ok') await takeMedicationFromSpeech(btn);
    else if (act === 'pilula-take') await takePilulaFromSpeech(btn);
    else if (act === 'pilula-next') await nextPilulaFromSpeech();
    else if (act === 'pilula-fav') await togglePilulaFav();
    else if (act === 'pilula-create') openCreatePilula();
    else if (act === 'pilula-del') await deletePilulaCustom();
    else if (act === 'leitura-go') { await dismissReminder('leitura'); await refreshAll(); openLeitura(); }
    else if (act === 'mobi-go')    { await dismissReminder('mobi');    await refreshAll(); openMobi(); }
    else if (act === 'atencao-go') { await dismissReminder('atencao'); await refreshAll(); openAtencao(); }
    else if (act === 'foco-go')    { await dismissReminder('foco');    await refreshAll(); openBloco(); }
    else if (act === 'fechar-go')  { await dismissReminder('fechar_dia'); await refreshAll(); openCycle(dayKey()); }
    else if (act === 'carregar-go') { await dismissReminder('carregar_dia'); _batNudge = null; await refreshAll(); } // a pílula do dia já aparece na fala
    else if (act === 'break-go')   { _batNudge = null; openBreak(); }
    else if (act === 'nudge-ok')   { _batNudge = null; renderPlant(state); await refreshSpeechAsync(); }
    else if (isDepois || act === 'dismiss') {
      const badge = $('miniBadge'); if (badge) badge.classList.remove('show');
      snoozeSpeech(20); // some da fala agora; volta em 20min (o lembrete segue pendente)
      renderPlant(state);
      await refreshSpeechAsync();
    }
  });

  // v1.5 · TOCAR no personagem = ele fala outra coisinha de carinho + reage.
  // v1.6 · se ele está murcho/escondido, o toque REVIVE (nunca morre — recupera com 1 carinho).
  const plantTap = $('plant');
  if (plantTap) plantTap.addEventListener('click', async () => {
    const curMood = plantTap.getAttribute('data-mood');
    const isDown = curMood === 'murcha' || curMood === 'escondida';
    if (isDown) {
      // Murcha-e-revive: reanima de verdade (levanta a vitalidade mais baixa pra durar além do glow).
      // SEM XP — é afeto, não tarefa (anti-overjustification).
      _carePeekText = REVIVE_LINES[Math.floor(Math.random() * REVIVE_LINES.length)];
      _carePeekUntil = Date.now() + 4500;
      _lastCareTs = Date.now(); // computeMood → radiante na hora
      plantTap.classList.remove('sleeping');
      const plants = state.gamification?.plants || {};
      let lowKey = PLANT_KEYS[0], lowVit = 101;
      for (const k of PLANT_KEYS) { const v = plants[k]?.vit ?? 100; if (v < lowVit) { lowVit = v; lowKey = k; } }
      await bumpPlantVit(lowKey, 8, plantTap);
      playCareAnimation('revive');
      playCreatureSound('talk');
      renderPlant(state);
      burstHearts();
      setTimeout(() => { try { renderPlant(state); refreshSpeechAsync(); } catch (e) {} }, 4600);
      return;
    }
    _carePhraseIdx++;
    _carePeekText = '';
    _carePeekUntil = Date.now() + 4500;
    reactBlob('perk');
    playCreatureSound('talk');
    renderPlant(state);
    burstHearts();
    setTimeout(() => { try { renderPlant(state); refreshSpeechAsync(); } catch (e) {} }, 4600);
  });

  $('cardBloco').addEventListener('click', openBloco);
  $('cardBreak')?.addEventListener('click', openBreak);
  $('cardMobi').addEventListener('click', openMobi);
  $('cardAtencao').addEventListener('click', openAtencao);
  // V7.1 · cardLeitura (substituiu o reading-card grande)
  const cardLeitura = $('cardLeitura');
  if (cardLeitura) cardLeitura.addEventListener('click', () => {
    // Se leitura está rodando, abre o runner; senão abre o setup
    if (typeof leituraState !== 'undefined' && leituraState) openLeituraRunner();
    else openLeitura();
  });
  $('footAchBtn')?.addEventListener('click', openConquistas);

  $('priorityAddBtn').addEventListener('click', async () => {
    const v = $('priorityInput').value;
    await addPriority(v);
    $('priorityInput').value = '';
  });
  $('priorityInput').addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      await addPriority($('priorityInput').value);
      $('priorityInput').value = '';
    }
  });


  window.jardim.reminders.onChanged(() => renderReminders());

  setInterval(() => renderReminders(), 60 * 1000);

  // Detector de novo dia (rola às 4h da manhã) + rotação horária do jardim.
  // - Novo dia: re-renderiza tudo (UI consistente entre dias).
  // - Nova hora: re-renderiza plant pra rotacionar animais (Lucas V3 · "rodízio
  //   dos elementos ao longo das horas").
  let _lastDayKey = dayKey();
  let _lastHour = new Date().getHours();
  setInterval(async () => {
    const cur = dayKey();
    const curHour = new Date().getHours();
    if (cur !== _lastDayKey) {
      const prev = _lastDayKey;
      _lastDayKey = cur;
      _lastHour = curHour;
      console.log('[novo dia]', prev, '→', cur);
      // V8.3 · Roda rollovers + refreshAll (re-renderiza TUDO baseado em state novo)
      try { await rolloverPlants(); } catch (e) { console.warn('rolloverPlants on new day:', e); }
      try { await rolloverNegativeLimits(); } catch (e) { console.warn('rolloverNegativeLimits on new day:', e); }
      try { await refreshAll(); } catch (e) { console.warn('refreshAll on new day:', e); }
      try { greet(); } catch (e) { console.warn('greet on new day:', e); }
    } else if (curHour !== _lastHour) {
      _lastHour = curHour;
      try { renderPlant(state); } catch (e) { console.warn('renderPlant on new hour:', e); }
    }
  }, 60 * 1000);
}

// V8.1+V8.2 · Scroll suave (Lucas pediu mais lento ainda)
// Multipliers diferentes: mouse wheel 0.22 (bem lento) · trackpad 0.55 (sutil)
(function attachSmoothScroll() {
  let targetScroll = 0;
  let rafPending = false;
  let initialized = false;
  function step() {
    rafPending = false;
    const current = window.scrollY;
    const diff = targetScroll - current;
    if (Math.abs(diff) < 0.5) {
      window.scrollTo(0, targetScroll);
      return;
    }
    window.scrollTo(0, current + diff * 0.18);
    rafPending = true;
    requestAnimationFrame(step);
  }
  window.addEventListener('wheel', (e) => {
    if (document.body.classList.contains('mini')) return;
    const scrim = document.getElementById('scrim');
    if (scrim && !scrim.classList.contains('hidden')) return;
    // Detecta tipo de entrada: mouse wheel é mais agressivo, trackpad mais sutil
    const isMouseWheel = e.deltaMode === 1 || Math.abs(e.deltaY) > 50;
    // V8.5 · Lucas: "scroll ainda muito rápido, diminui mais (trackpad principalmente)"
    const multiplier = isMouseWheel ? 0.18 : 0.30;
    e.preventDefault();
    if (!initialized) { targetScroll = window.scrollY; initialized = true; }
    targetScroll = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, targetScroll + e.deltaY * multiplier));
    if (!rafPending) { rafPending = true; requestAnimationFrame(step); }
  }, { passive: false });
})();

document.addEventListener('DOMContentLoaded', init);
