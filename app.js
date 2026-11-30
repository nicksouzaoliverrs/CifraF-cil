import { layout, colX, SECTIONS, transposeBody, transposeChord, usesFlats, parseKey, keyName, keyList, guessKey, diatonic, importText } from './cifra.js';
import { buildPDF, pdfName } from './pdf.js';
import * as cloud from './cloud.js';

const $ = s => document.querySelector(s);
const LS = 'cifra-pwa:v1';
let items = [], curId = null, user = null, teamOk = true;

const SAMPLE = {
  title: 'Nome Da Música', artist: 'Nome Da Banda ou Artista', key: 'C',
  body: [
    '[INTRO] Em',
    '',
    '[VERSO 1]',
    'Em                    C',
    'Escreva o verso aqui',
    '',
    '[REFRÃO] 2x',
    'Em             G',
    'Escreva o refrão aqui',
  ].join('\n'),
};

// ---------- armazenamento local ----------
function load() {
  try { items = JSON.parse(localStorage.getItem(LS) || '[]'); } catch { items = []; }
  try { curId = localStorage.getItem(LS + ':cur') || null; } catch { curId = null; }
}
let saveT;
function persist(now) {
  clearTimeout(saveT);
  const go = () => { try { localStorage.setItem(LS, JSON.stringify(items)); localStorage.setItem(LS + ':cur', curId || ''); } catch {} };
  now ? go() : (saveT = setTimeout(go, 250));
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const cur = () => items.find(i => i.id === curId);

function newCifra(data = SAMPLE) {
  const c = { id: uid(), title: data.title || '', artist: data.artist || '', key: data.key || '', body: data.body || '', updatedAt: Date.now(), shared: false };
  items.unshift(c); curId = c.id; persist(true);
  fillEditor(); renderList(); renderPreview(); setTab('edit');
  return c;
}

// ---------- interface ----------
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
function setTab(tab) {
  $('#app').dataset.tab = tab;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'prev') requestAnimationFrame(fit);
}

function renderList() {
  const q = $('#search').value.trim().toLowerCase();
  const ul = $('#list'); ul.innerHTML = '';
  const rows = items.filter(i => !q || (i.title + ' ' + i.artist).toLowerCase().includes(q)).sort((a, b) => b.updatedAt - a.updatedAt);
  if (!rows.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = q ? 'Nada encontrado.' : 'Nenhuma cifra ainda.'; ul.append(li); return; }
  for (const c of rows) {
    const li = document.createElement('li'); if (c.id === curId) li.className = 'on';
    const b = document.createElement('button');
    const t = document.createElement('div'); t.className = 't'; t.textContent = c.title || 'Sem título';
    const s = document.createElement('div'); s.className = 's';
    s.textContent = [c.artist, c.key && 'Tom ' + c.key, c.shared && ('☁' + (c.ownerName && user && c.ownerUid !== user.uid ? ' ' + c.ownerName.split(' ')[0] : ''))].filter(Boolean).join(' · ');
    b.append(t, s);
    b.onclick = () => { curId = c.id; persist(true); fillEditor(); renderList(); renderPreview(); setTab('edit'); };
    li.append(b); ul.append(li);
  }
}

function fillEditor() {
  const c = cur();
  for (const id of ['title', 'artist', 'key', 'body']) { $('#' + id).value = c ? c[id] : ''; $('#' + id).disabled = !c; }
  $('#chkShare').checked = !!c?.shared;
  updateShareBox(); renderChordBar(); renderToList();
  $('#status').textContent = '';
}

function renderChordBar() {
  const bar = $('#chordBar'); bar.innerHTML = '';
  for (const ch of diatonic($('#key').value || guessKey($('#body').value))) {
    const b = document.createElement('button'); b.textContent = ch; b.title = 'Inserir ' + ch;
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => insertText(ch + '  ');
    bar.append(b);
  }
}
function renderToList() {
  const sel = $('#selTo'); const k = parseKey($('#key').value || guessKey($('#body').value));
  sel.innerHTML = '<option value="">Transpor para…</option>';
  for (const name of keyList(!!k?.minor)) { const o = document.createElement('option'); o.value = name; o.textContent = name; sel.append(o); }
}

function renderPreview() {
  const c = cur(); const host = $('#pages'); host.innerHTML = '';
  if (!c) return;
  for (const p of layout(c).pages) {
    const pg = document.createElement('div'); pg.className = 'page';
    p.cols.forEach((col, ci) => {
      const cd = document.createElement('div'); cd.className = 'col'; cd.style.left = colX(ci) + 'pt';
      for (const line of col) {
        const ld = document.createElement('div'); ld.className = 'ln'; ld.style.height = line.lh + 'pt'; ld.style.fontSize = line.size + 'pt';
        for (const s of line.segs) { const sp = document.createElement('span'); sp.className = 'c-' + s.c; sp.textContent = s.t; ld.append(sp); }
        cd.append(ld);
      }
      pg.append(cd);
    });
    host.append(pg);
  }
  fit();
}
function fit() {
  const stage = $('#stage'); const pages = $('#pages'); const sc = $('#scaler');
  const w = stage.clientWidth - 28; if (w <= 0) return;
  const pageW = 595.28 * 96 / 72;
  const k = Math.min(1.25, w / pageW);
  pages.style.transform = `scale(${k})`;
  sc.style.width = pageW * k + 'px';
  sc.style.height = pages.offsetHeight * k + 'px';
}

// ---------- edição ----------
let pushT;
function touch() {
  const c = cur(); if (!c) return;
  c.updatedAt = Date.now(); persist(); renderPreview(); renderList();
  $('#status').textContent = 'Salvo';
  if (c.shared && user && cloud.cloudEnabled) { clearTimeout(pushT); pushT = setTimeout(() => pushNow(c), 1200); }
}
async function pushNow(c) {
  try { await cloud.pushCifra(c, user); $('#status').textContent = 'Salvo na nuvem'; }
  catch (e) { $('#status').textContent = 'Falha ao enviar'; console.warn(e); }
}
for (const id of ['title', 'artist', 'key', 'body']) {
  $('#' + id).addEventListener('input', () => {
    const c = cur(); if (!c) return; c[id] = $('#' + id).value;
    if (id === 'key' || id === 'body') { renderChordBar(); if (id === 'key') renderToList(); }
    touch();
  });
}
function setBody(v) { $('#body').value = v; cur().body = v; }
function insertText(txt) {
  const ta = $('#body'); if (ta.disabled) return;
  ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); ta.focus();
  ta.dispatchEvent(new Event('input'));
}
function buildSecBar() {
  const bar = $('#secBar');
  for (const name of SECTIONS) {
    const b = document.createElement('button'); b.textContent = name; b.title = 'Inserir [' + name + ']';
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => {
      const ta = $('#body'); const before = ta.value.slice(0, ta.selectionStart);
      const pre = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      insertText(`${pre}[${name}]\n`);
    };
    bar.append(b);
  }
}
$('#btnTimes').onmousedown = e => e.preventDefault();
$('#btnTimes').onclick = () => {
  const ta = $('#body'); const v = ta.value; const s = ta.selectionStart;
  const end = v.indexOf('\n', s); const lineEnd = end < 0 ? v.length : end;
  const lineStart = v.lastIndexOf('\n', s - 1) + 1;
  if (/^\s*\[/.test(v.slice(lineStart, lineEnd))) { ta.setSelectionRange(lineEnd, lineEnd); insertText(' 2x'); } else insertText(' 2x');
};
$('#btnChordLine').onmousedown = e => e.preventDefault();
$('#btnChordLine').onclick = () => {
  const ta = $('#body'); const v = ta.value; const ls = v.lastIndexOf('\n', ta.selectionStart - 1) + 1;
  ta.setRangeText('\n', ls, ls, 'end'); ta.setSelectionRange(ls, ls); ta.focus();
  ta.dispatchEvent(new Event('input'));
};

// ---------- transposição ----------
function transposeBy(n, targetName) {
  const c = cur(); if (!c) return;
  let key = (c.key || '').trim() || guessKey(c.body);
  const k = parseKey(key);
  if (!k) { toast('Defina o tom (ex.: C ou Em) para transpor.'); return; }
  const idx = (k.idx + n + 120) % 12;
  const name = targetName || keyName(idx, k.minor);
  setBody(transposeBody(c.body, n, usesFlats(name)));
  c.key = name; $('#key').value = name;
  renderChordBar(); renderToList(); touch();
}
$('#trUp').onclick = () => transposeBy(1);
$('#trDown').onclick = () => transposeBy(-1);
$('#selTo').onchange = e => {
  const c = cur(); const to = parseKey(e.target.value); const from = parseKey((c?.key || '').trim() || guessKey(c?.body || ''));
  if (!to || !from) { toast('Defina o tom atual primeiro.'); e.target.value = ''; return; }
  transposeBy(((to.idx - from.idx) % 12 + 12) % 12, e.target.value);
  e.target.value = '';
};

// ---------- ações ----------
$('#btnNew').onclick = () => newCifra({ title: '', artist: '', key: '', body: '[INTRO]\n\n[VERSO 1]\n' });
$('#btnDup').onclick = () => { const c = cur(); if (c) { newCifra({ ...c, title: (c.title || 'Sem título') + ' (cópia)' }); toast('Cifra duplicada.'); } };
$('#btnDel').onclick = async () => {
  const c = cur(); if (!c || !confirm(`Excluir "${c.title || 'Sem título'}"?` + (c.shared ? '\nEla também sai da equipe.' : ''))) return;
  if (c.shared && user && cloud.cloudEnabled) { try { await cloud.removeCifra(c.id); } catch (e) { toast('Não foi possível excluir da equipe (só o dono pode).'); return; } }
  items = items.filter(i => i.id !== c.id); curId = items[0]?.id || null; persist(true);
  if (!curId) newCifra(); else { fillEditor(); renderList(); renderPreview(); }
};
$('#btnPdf').onclick = async () => {
  const c = cur(); if (!c) return;
  const btn = $('#btnPdf'); btn.disabled = true;
  try { const doc = await buildPDF(c); doc.save(pdfName(c)); toast('PDF gerado.'); }
  catch (e) { console.error(e); toast('Não consegui gerar o PDF: ' + e.message, 4000); }
  btn.disabled = false;
};
$('#btnPaste').onclick = () => { $('#pasteBox').value = ''; $('#dlgPaste').showModal(); $('#pasteBox').focus(); };
$('#pasteOk').onclick = () => {
  const raw = $('#pasteBox').value; if (!raw.trim()) return;
  const d = importText(raw); newCifra(d);
  toast(d.title ? 'Cifra criada. Confira título, artista e tom.' : 'Cifra criada. Preencha título e artista.', 3500);
};
$('#search').oninput = renderList;
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
window.addEventListener('resize', fit);
if (window.ResizeObserver) new ResizeObserver(fit).observe($('#stage'));
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); persist(true); toast('Salvo.'); } });

// ---------- nuvem (Firebase) ----------
function updateShareBox() {
  const c = cur(); const box = $('#chkShare');
  box.disabled = !(user && c);
  box.parentElement.title = user ? '' : (cloud.cloudEnabled ? 'Entre com o Google para compartilhar' : 'Nuvem ainda não configurada');
  box.parentElement.hidden = !cloud.cloudEnabled;
}
$('#chkShare').onchange = async e => {
  const c = cur(); if (!c || !user) return;
  if (e.target.checked) {
    c.shared = true; c.ownerUid = c.ownerUid || user.uid; c.ownerName = c.ownerName || user.name; c.updatedAt = Date.now();
    await pushNow(c); toast('Compartilhada com a equipe.');
  } else {
    if (c.ownerUid && c.ownerUid !== user.uid) { e.target.checked = true; toast('Só o dono pode tirar da equipe.'); return; }
    try { await cloud.removeCifra(c.id); c.shared = false; toast('Voltou a ser só sua (neste aparelho).'); }
    catch { e.target.checked = true; toast('Não foi possível remover da equipe.'); }
  }
  persist(true); renderList();
};
$('#btnLogin').onclick = async () => {
  try { if (user) { if (confirm('Sair da conta ' + user.email + '?')) await cloud.logout(); } else await cloud.login(); }
  catch (e) { toast('Login falhou: ' + (e.code || e.message), 4000); }
};
function onDocs(changes) {
  teamOk = true;
  for (const ch of changes) {
    const i = items.findIndex(x => x.id === ch.id);
    if (ch.type === 'removed') { if (i >= 0) { if (items[i].id === curId) curId = null; items.splice(i, 1); } continue; }
    const d = ch.data;
    if (i < 0) items.push({ id: ch.id, ...d, shared: true });
    else if ((d.updatedAt || 0) >= items[i].updatedAt) {
      const typing = items[i].id === curId && document.activeElement && ['body', 'title', 'artist', 'key'].includes(document.activeElement.id);
      if (!typing || (d.updatedAt || 0) > items[i].updatedAt) Object.assign(items[i], d, { shared: true });
    }
  }
  if (!curId || !cur()) curId = items[0]?.id || null;
  persist(true);
  if (!(document.activeElement && ['body', 'title', 'artist', 'key'].includes(document.activeElement.id))) fillEditor();
  renderList(); renderPreview();
}
async function startCloud() {
  if (!cloud.cloudEnabled) return;
  const btn = $('#btnLogin'); btn.hidden = false;
  await cloud.initCloud({
    onUser: u => {
      user = u; btn.textContent = u ? (u.name || u.email).split(' ')[0] + ' · sair' : 'Entrar com Google';
      const chip = $('#chipMode'); chip.textContent = u ? 'Equipe' : 'Local'; chip.classList.toggle('on', !!u);
      updateShareBox();
    },
    onDocs,
    onError: e => {
      console.warn(e);
      toast(e.code === 'permission-denied' ? 'Seu e-mail ainda não está na equipe. Peça para cadastrarem.' : 'Nuvem indisponível: ' + (e.code || e.message), 4500);
    },
  });
  btn.textContent = 'Entrar com Google';
}

// ---------- início ----------
load();
buildSecBar();
if (!items.length) newCifra(); else { if (!cur()) curId = items[0].id; fillEditor(); renderList(); renderPreview(); }
startCloud();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
