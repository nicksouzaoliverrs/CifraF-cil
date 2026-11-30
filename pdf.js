import { layout, colX, MARGIN, COLORS, BOLD, CHAR_W } from './cifra.js';

let fonts;
async function loadFonts() {
  if (fonts) return fonts;
  const get = async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Fonte não encontrada: ' + url);
    const b = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  };
  fonts = [await get('vendor/Inconsolata-Regular.ttf'), await get('vendor/Inconsolata-Bold.ttf')];
  return fonts;
}

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const clean = s => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/ /g, ' ');

export async function buildPDF(c) {
  if (!window.jspdf) throw new Error('Biblioteca de PDF não carregou');
  const { jsPDF } = window.jspdf;
  const [reg, bold] = await loadFonts();
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.addFileToVFS('Inconsolata-Regular.ttf', reg);
  doc.addFont('Inconsolata-Regular.ttf', 'Inconsolata', 'normal');
  doc.addFileToVFS('Inconsolata-Bold.ttf', bold);
  doc.addFont('Inconsolata-Bold.ttf', 'Inconsolata', 'bold');

  const { pages } = layout(c);
  pages.forEach((p, pi) => {
    if (pi) doc.addPage();
    p.cols.forEach((col, ci) => {
      let y = MARGIN;
      for (const line of col) {
        let x = colX(ci);
        for (const s of line.segs) {
          const w = s.t.length * line.size * CHAR_W;
          if (s.t.trim()) {
            doc.setFont('Inconsolata', BOLD[s.c] ? 'bold' : 'normal');
            doc.setFontSize(line.size);
            doc.setTextColor(...hex(COLORS[s.c]));
            doc.text(clean(s.t), x, y + line.size * 0.92);
          }
          x += w;
        }
        y += line.lh;
      }
    });
  });
  doc.setProperties({ title: (c.title || 'Cifra') + (c.artist ? ' - ' + c.artist : '') });
  return doc;
}

export const pdfName = c => ((c.title || 'cifra') + (c.artist ? ' - ' + c.artist : '')).replace(/[\\/:*?"<>|]+/g, '').trim() + '.pdf';
