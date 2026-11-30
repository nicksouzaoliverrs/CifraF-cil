// Núcleo da cifra: parser, transposição, importação e layout (compartilhado entre prévia e PDF).

// ---------- Medidas da página (iguais ao modelo .docx: A4, margens 5 mm, 2 colunas) ----------
export const PAGE_W = 595.28, PAGE_H = 841.89;
export const MARGIN = 14.15;          // 283 twips
export const COL_W = 276.45;          // 5529 twips
export const COL_GAP = 14.25;         // 285 twips
export const BASE_PT = 12;            // tamanho base do corpo (Inconsolata ~ Consolas 11)
export const CHAR_W = 0.5;            // largura do caractere (em em) da Inconsolata
export const LINE_H = 1.2;

export const COLORS = { txt: '#000000', sec: '#000000', chord: '#FF6600', red: '#FF0000', title: '#000000', artist: '#FF6600' };
export const BOLD = { txt: false, sec: true, chord: true, red: true, title: true, artist: true };
export const SECTIONS = ['INTRO', 'VERSO 1', 'VERSO 2', 'PRÉ-REFRÃO', 'REFRÃO', 'PONTE', 'SOLO', 'FINAL'];

// ---------- Acordes ----------
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = '(?:maj|min|dim|aug|sus|add|m|M|°|º|\\+|-|b|#|\\d|\\([^)]*\\))*';
const CHORD = new RegExp(`^([A-G][#b]?)(${QUAL})(?:/([A-G][#b]?))?$`);
const SEP = /^(?:[|\-–—./:·%]+|n\.?c\.?|\(?\d+x\)?|\(?x\d+\)?|bis|repete)$/i;
const MULT = /^\(?(?:\d+x|x\d+)\)?$/i;

function core(tok) {
  let body = tok, pre = '', post = '';
  while (body.startsWith('(')) { pre += '('; body = body.slice(1); }
  while (body.endsWith(')') && (body.match(/\)/g) || []).length > (body.match(/\(/g) || []).length) { post = ')' + post; body = body.slice(0, -1); }
  return { pre, body, post };
}
export const isChordTok = t => CHORD.test(core(t).body);
const isSepTok = t => SEP.test(t);
const rootIdx = r => (ROOT[r[0]] + (r[1] === '#' ? 1 : r[1] === 'b' ? -1 : 0) + 12) % 12;

export function isChordLine(line) {
  const toks = line.trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return false;
  let chords = 0;
  for (const t of toks) {
    if (isChordTok(t)) chords++;
    else if (!isSepTok(t)) return false;
  }
  return chords > 0;
}

function tokenize(str) {
  return str.split(/(\s+)/).filter(s => s !== '').map(t =>
    /^\s+$/.test(t) ? { t, c: 'txt' }
    : isChordTok(t) ? { t, c: 'chord' }
    : MULT.test(t) ? { t, c: 'red' }
    : { t, c: 'txt' });
}

// Uma linha do texto -> { kind, segs:[{t,c}] }
export function segmentLine(line) {
  const m = line.match(/^(\s*)(\[[^\]]*\])(.*)$/);
  if (m) {
    const segs = [];
    if (m[1]) segs.push({ t: m[1], c: 'txt' });
    segs.push({ t: m[2], c: 'sec' });
    segs.push(...tokenize(m[3]));
    return { kind: 'sec', segs };
  }
  if (isChordLine(line)) return { kind: 'chord', segs: tokenize(line) };
  return { kind: 'lyric', segs: line ? [{ t: line, c: 'txt' }] : [] };
}

// ---------- Transposição ----------
export function transposeChord(ch, n, flats) {
  const { pre, body, post } = core(ch);
  const m = body.match(CHORD);
  if (!m) return ch;
  const tr = r => (flats ? FLAT : SHARP)[(rootIdx(r) + n % 12 + 12) % 12];
  return pre + tr(m[1]) + m[2] + (m[3] ? '/' + tr(m[3]) : '') + post;
}

export function transposeLine(line, n, flats) {
  const seg = segmentLine(line);
  if (seg.kind === 'lyric') return line;
  let out = '', shift = 0;
  for (const s of seg.segs) {
    if (s.c === 'chord') {
      const nt = transposeChord(s.t, n, flats);
      out += nt; shift += s.t.length - nt.length;
    } else if (seg.kind === 'chord' && /^\s+$/.test(s.t)) {
      const L = Math.max(1, s.t.length + shift);
      out += ' '.repeat(L); shift += s.t.length - L;
    } else out += s.t;
  }
  return out;
}
export const transposeBody = (body, n, flats) => body.split('\n').map(l => transposeLine(l, n, flats)).join('\n');

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);
export const usesFlats = key => FLAT_KEYS.has((key || '').trim());

export function parseKey(key) {
  const m = (key || '').trim().match(/^([A-G][#b]?)(m(?!aj))?/);
  return m ? { idx: rootIdx(m[1]), minor: !!m[2] } : null;
}
const MAJOR_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_NAMES = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
export const keyName = (idx, minor) => (minor ? MINOR_NAMES : MAJOR_NAMES)[((idx % 12) + 12) % 12];
export const keyList = minor => (minor ? MINOR_NAMES : MAJOR_NAMES);

export function guessKey(body) {
  for (const l of (body || '').split('\n')) {
    const s = segmentLine(l);
    const c = s.segs.find(x => x.c === 'chord');
    if (c) {
      const m = core(c.t).body.match(CHORD);
      if (m) return m[1] + (/^m(?!aj)/.test(m[2]) ? 'm' : '');
    }
  }
  return '';
}

// Acordes do campo harmônico do tom (para a barra de acordes)
export function diatonic(key) {
  const k = parseKey(key);
  if (!k) return ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'G7'];
  const names = usesFlats(keyName(k.idx, k.minor)) ? FLAT : SHARP;
  const N = (o, q = '') => names[(k.idx + o) % 12] + q;
  return k.minor
    ? [N(0, 'm'), N(5, 'm'), N(7, 'm'), N(3), N(8), N(10), N(7, '7')]
    : [N(0), N(2, 'm'), N(4, 'm'), N(5), N(7), N(9, 'm'), N(7, '7')];
}

// ---------- Importar texto colado ----------
const SEC_WORDS = '(intro|introdu[cç][aã]o|verso|estrofe|refr[aã]o|pr[eé][- ]?refr[aã]o|ponte|solo|final|coda|interl[uú]dio|instrumental|bridge|chorus|verse|pre[- ]?chorus|outro|tag)';
const SEC_RE = new RegExp(`^\\s*\\[?\\s*${SEC_WORDS}\\s*(\\d*)(?!\\w)\\s*\\]?\\s*:?\\s*(.*)$`, 'i');

export function importText(raw) {
  let lines = String(raw || '').replace(/\r/g, '').replace(/\t/g, '    ').split('\n').map(l => l.replace(/\s+$/, ''));
  let title = '', artist = '', key = '';

  // Tom: X
  lines = lines.filter(l => {
    const m = l.match(/^\s*tom\s*:\s*([A-G][#b]?m?[^\s]*)/i);
    if (m && !key) { key = m[1]; return false; }
    return !m;
  });

  while (lines.length && !lines[0].trim()) lines.shift();
  const isStruct = l => !l.trim() || segmentLine(l).kind !== 'lyric';
  if (lines.length && !isStruct(lines[0])) {
    title = lines.shift().trim();
    if (lines.length && !isStruct(lines[0]) && lines[0].trim().length <= 50) {
      const next = lines[1];
      if (next === undefined || isStruct(next)) artist = lines.shift().trim();
    }
  }

  lines = lines.map(l => {
    const m = l.match(SEC_RE);
    if (!m) return l;
    const rest = m[3].trim();
    const restOk = !rest || tokenize(rest).every(s => s.c !== 'txt' || /^\s+$/.test(s.t));
    if (!restOk) return l;
    const name = (m[1] + (m[2] ? ' ' + m[2] : '')).toUpperCase().replace('REFRAO', 'REFRÃO').replace('PRE REFRÃO', 'PRÉ-REFRÃO').replace('PRÉ REFRÃO', 'PRÉ-REFRÃO');
    return `[${name}]` + (rest ? ' ' + rest : '');
  });

  // no máximo 1 linha em branco seguida
  const out = [];
  for (const l of lines) {
    const blank = !l.trim();
    if (blank && (!out.length || out[out.length - 1] === '')) continue;
    out.push(blank ? '' : l);
  }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  const body = out.join('\n');
  if (!key) key = guessKey(body);
  return { title, artist, key, body };
}

// ---------- Layout (colunas e páginas) ----------
const sumLen = segs => segs.reduce((a, s) => a + s.t.length, 0);

export function layout(c) {
  const bodyLines = (c.body || '').replace(/\r/g, '').split('\n').map(segmentLine);
  const maxChars = Math.max(1, ...bodyLines.map(l => sumLen(l.segs)));
  const size = Math.max(6, Math.min(BASE_PT, Math.floor((COL_W / (CHAR_W * maxChars)) * 10) / 10));
  const fit = (txt, max) => Math.max(8, Math.min(max, Math.floor((COL_W / (CHAR_W * Math.max(1, txt.length))) * 10) / 10));

  const title = (c.title || '').trim() || 'Sem título';
  const artist = (c.artist || '').trim();
  const items = [{ kind: 'head', size: fit(title, 16), segs: [{ t: title, c: 'title' }] }];
  if (artist) items.push({ kind: 'head', size: fit(artist, 15), segs: [{ t: artist, c: 'artist' }] });
  if ((c.key || '').trim()) items.push({ kind: 'head', size: 12, segs: [{ t: 'Tom: ', c: 'sec' }, { t: c.key.trim(), c: 'artist' }] });
  items.push({ kind: 'lyric', size, segs: [] });
  for (const l of bodyLines) items.push({ ...l, size });

  const usable = PAGE_H - 2 * MARGIN;
  const pages = [{ cols: [[], []] }];
  let col = 0, y = 0;
  const next = () => { col++; y = 0; if (col > 1) { pages.push({ cols: [[], []] }); col = 0; } };
  items.forEach((it, i) => {
    const lh = it.size * LINE_H;
    if (it.kind === 'sec' && y + lh * 3 > usable) next();   // não deixa cabeçalho de seção órfão
    if (y + lh > usable) next();
    if (y === 0 && !it.segs.length && i > 0) return;         // sem linha em branco no topo da coluna
    pages[pages.length - 1].cols[col].push({ ...it, lh });
    y += lh;
  });
  return { pages, size };
}

export const colX = i => MARGIN + i * (COL_W + COL_GAP);
