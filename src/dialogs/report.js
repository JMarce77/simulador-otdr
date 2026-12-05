import { emit } from '../events.js';
import { buildRows, computeORL, evTypeName, globalStatus, measure4pt, measureSection } from '../core/analysis.js';
import { DEVICE, IDENT_FIELDS, PORTS, fmtPulse, thrV } from '../core/constants.js';
import { esc } from '../core/util.js';
import { msgBox, openDialog, val } from './dialog.js';
import { S } from '../state.js';
import { proposedName } from '../storage/files.js';
import { drawAll, drawGraph } from '../ui/graph.js';
import { download, f1, f3, fmtDist, toast, unitLabel } from '../ui/ui.js';

/* =====================================================================
   INFORMES (PDF mediante impresión / XML) — manual cap. 9
   ===================================================================== */
function reportTraces(m) {
  const wls = Object.keys(m.traces).map(Number).sort((a, b) => a - b).filter(w => m.traces[w].analysis);
  if (S.prefs.repTraces === 'Actual' && S.cur.src === 'main' && wls.includes(S.cur.wl)) return [S.cur.wl];
  return wls;
}
function reportHTML(m) {
  const sec = S.prefs.repSec, U = unitLabel(), id = m.ident || {}, st = m.settings;
  const gs = globalStatus(m);
  const esc2 = (s) => esc(s || '—');
  let h = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Informe OTDR — ${esc(m.name || proposedName())}</title><style>
    body{font-family:Segoe UI,Arial,sans-serif;color:#111;margin:24px;font-size:12px} h1{font-size:20px;margin:0} h2{font-size:14px;color:#1d4987;border-bottom:2px solid #1d4987;padding-bottom:3px;margin:18px 0 8px}
    table{border-collapse:collapse;width:100%;margin-bottom:6px} th,td{border:1px solid #9aa7b8;padding:3px 6px;text-align:right} th{background:#e8edf3;text-align:center} td.l{text-align:left}
    .fail{background:#d61c1c;color:#fff} .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #f2b705;padding-bottom:8px}
    .st{font-size:18px;font-weight:800;padding:6px 14px;border-radius:6px;color:#fff} .pass{background:#2b8a3e} .failb{background:#c92a2a} .unk{background:#7d8896}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px} .kv{display:flex;justify-content:space-between;border-bottom:1px dotted #bbb;padding:2px 0} .kv b{font-weight:600;color:#444}
    .page{page-break-inside:avoid} img{width:100%;border:1px solid #7f8c9d} @media print{.noprint{display:none}}
    </style></head><body>
    <div class="noprint" style="margin-bottom:12px"><button onclick="window.print()" style="font-size:14px;padding:6px 16px">Imprimir / Guardar como PDF</button></div>
    <div class="hdr"><div><h1>Informe de prueba OTDR</h1><div>EXFO ${DEVICE.platform} — ${DEVICE.model}</div><div>${esc(m.name || proposedName())} · ${new Date(m.date).toLocaleString('es')}</div></div>
    ${sec.global ? `<div class="st ${gs === 'pass' ? 'pass' : gs === 'fail' ? 'failb' : 'unk'}">${gs === 'pass' ? '✔ Correcto' : gs === 'fail' ? '✖ Incorrecto' : '? Desconocido'}</div>` : ''}</div>`;
  if (sec.general) h += `<h2>Información general</h2><div class="grid2">${[['Nombre de archivo', m.name || proposedName()], ['Fecha y hora de la prueba', new Date(m.date).toLocaleString('es')], ['Referencia de cable', id.cableId], ['Referencia de fibra', id.fiberId], ['Referencia de trabajo', id.job], ['Cliente', id.customer], ['Empresa', id.company], ['Comentarios', id.comments]].map(([k, v]) => `<div class="kv"><b>${k}</b><span>${esc2(v)}</span></div>`).join('')}</div>`;
  if (sec.locations) h += `<h2>Ubicaciones</h2><div class="grid2">${[['Ubicación A', id.locA], ['Ubicación B', id.locB], ['Operador A', id.opA], ['Operador B', id.opB], ['Modelo', DEVICE.model], ['Número de serie', DEVICE.serial], ['Fecha de calibración', DEVICE.calib], ['Puerto', PORTS[m.port] ? PORTS[m.port].label : m.port]].map(([k, v]) => `<div class="kv"><b>${k}</b><span>${esc2(v)}</span></div>`).join('')}</div>`;
  for (const wl of reportTraces(m)) {
    const tr = m.traces[wl]; const { rows, span } = buildRows(tr, st, true);
    h += `<div class="page"><h2>Traza ${wl} nm (${PORTS[tr.port].core})</h2>`;
    if (sec.results) {
      const spl = rows.filter(r => r.kind === 'event' && !r.excluded && (r.ev.type === 'nonreflective' || r.ev.type === 'positive')).map(r => r.ev.loss);
      h += `<table><tr><th>Longitud del tramo (${U})</th><th>Pérdida del tramo (dB)</th><th>Pérdida promedio (dB/km)</th><th>Pérdida empalme prom. (dB)</th><th>Pérdida empalme máx. (dB)</th><th>ORL del tramo (dB)</th><th>Estado</th></tr><tr><td>${fmtDist(span.len)}</td><td class="${span.fail.loss ? 'fail' : ''}">${f3(span.loss)}</td><td>${span.len > 0 ? f3(span.loss / span.len) : '—'}</td><td>${spl.length ? f3(spl.reduce((a, b) => a + b, 0) / spl.length) : '—'}</td><td>${spl.length ? f3(Math.max(...spl)) : '—'}</td><td class="${span.fail.orl ? 'fail' : ''}">${f1(span.orl)}</td><td class="${span.status === 'fail' ? 'fail' : ''}">${span.status === 'pass' ? 'Correcto' : span.status === 'fail' ? 'Incorrecto' : 'Desconocido'}</td></tr></table>`;
    }
    if (sec.graph) {
      const off = document.createElement('canvas');
      const mk = S.measMode === 'event' ? ['a', 'A', 'B', 'b'] : ['A', 'B'];
      drawGraph({ canvas: off, width: 900, height: 340, white: true, entries: [{ src: 'main', wl, tr }], cur: { src: 'main', wl, tr }, view: S.view || undefined, markers: sec.markers ? mk : [] });
      h += `<img src="${off.toDataURL('image/png')}" alt="Gráfico ${wl} nm">`;
      drawAll();
    }
    if (sec.markers) {
      const mkv = S.markers; const r4 = measure4pt(tr, mkv, st), rs = measureSection(tr, mkv);
      h += `<table><tr><th>a</th><th>A</th><th>B</th><th>b</th><th>A–B (${U})</th><th>Pérdida 4 puntos (dB)</th><th>Reflectancia máx. (dB)</th><th>Pérdida LSA A-B (dB)</th><th>Atenuación LSA (dB/km)</th><th>ORL A-B (dB)</th></tr><tr><td>${fmtDist(mkv.a)}</td><td>${fmtDist(mkv.A)}</td><td>${fmtDist(mkv.B)}</td><td>${fmtDist(mkv.b)}</td><td>${fmtDist(mkv.B - mkv.A)}</td><td>${f3(r4.loss)}</td><td>${r4.refl != null ? f1(r4.refl) : '—'}</td><td>${f3(rs.loss)}</td><td>${f3(rs.att)}</td><td>${f1(computeORL(tr, st, Math.min(mkv.A, mkv.B), Math.max(mkv.A, mkv.B)))}</td></tr></table>`;
    }
    if (sec.events) {
      h += `<table><tr><th>N.º</th><th>Tipo</th><th>Pos. (${U})</th><th>Pérdida (dB)</th><th>Reflect. (dB)</th><th>At. (dB/km)</th><th>Acum. (dB)</th><th>Comentario</th></tr>`;
      for (const r of rows) {
        if (r.kind === 'section') h += `<tr style="color:#555"><td>(${fmtDist(r.len)})</td><td class="l">Sección de fibra</td><td></td><td>${f3(r.loss)}</td><td></td><td class="${r.fail.att ? 'fail' : ''}">${f3(r.att)}</td><td>${r.cum != null ? f3(r.cum) : ''}</td><td></td></tr>`;
        else h += `<tr style="${r.excluded ? 'color:#999' : ''}"><td>${r.num ?? '–'}${r.ev.added ? '*' : ''}</td><td class="l">${evTypeName(r.ev)}${r.ev.modified ? ' *' : ''}${r.isStart ? ' (inicio de tramo)' : ''}${r.isEnd ? ' (final de tramo)' : ''}</td><td>${fmtDist(r.pos)}</td><td class="${r.fail.loss ? 'fail' : ''}">${f3(r.ev.loss)}</td><td class="${r.fail.refl ? 'fail' : ''}">${r.ev.refl != null ? f1(r.ev.refl) : '—'}</td><td></td><td>${r.cum != null ? f3(r.cum) : ''}</td><td class="l">${esc(r.ev.comment || '')}</td></tr>`;
      }
      h += '</table>';
    }
    if (sec.params) h += `<table><tr><th>Longitud de onda</th><th>Alcance</th><th>Pulso</th><th>Duración</th><th>IOR</th></tr><tr><td>${wl} nm</td><td>${tr.range.toFixed(2)} km</td><td>${fmtPulse(tr.pulse)}</td><td>${Math.round(tr.elapsed)} s</td><td>${st.ior[wl].toFixed(6)}</td></tr></table>`;
    h += '</div>';
  }
  if (sec.macro && m.macros.length) h += `<h2>Tabla de macrocurvaturas</h2><table><tr><th>Ubicación (${U})</th><th>Pérdida delta (dB)</th><th>Longitudes de onda</th></tr>${m.macros.map(x => `<tr><td>${fmtDist(x.pos)}</td><td>${f3(x.delta)}</td><td>${x.wlA} / ${x.wlB} nm</td></tr>`).join('')}</table>`;
  if (sec.thresholds) {
    const t = st.thr, wls = reportTraces(m); const on = (o) => o.on ? '' : ' (desactivado)';
    // Un único valor si coincide en todas las longitudes de onda; si no, uno por longitud de onda
    const vals = (o, fmt) => { const v = wls.map(w => fmt(thrV(o, w))); return new Set(v).size === 1 ? v[0] : wls.map((w, i) => `${w}: ${v[i]}`).join(' · '); };
    const n3 = (v) => v.toFixed(3), n1 = (v) => v.toFixed(1);
    h += `<h2>Umbrales de correcto/incorrecto</h2><div class="grid2">${[['Pérdida por empalme', `${vals(t.splice, n3)} dB${on(t.splice)}`], ['Pérdida por conector', `${vals(t.conn, n3)} dB${on(t.conn)}`], ['Reflectancia', `${vals(t.refl, n1)} dB${on(t.refl)}`], ['Atenuación de sección', `${vals(t.att, n3)} dB/km${on(t.att)}`], ['Pérdida del tramo', `${vals(t.spanLoss, n3)} dB${on(t.spanLoss)}`], ['Longitud del tramo', `${vals(t.spanLenMin, fmtDist)} – ${vals(t.spanLenMax, fmtDist)} ${U}${t.spanLenMin.on || t.spanLenMax.on ? '' : ' (desactivado)'}`], ['ORL del tramo', `${vals(t.orl, n1)} dB${on(t.orl)}`]].map(([k, v]) => `<div class="kv"><b>${k}</b><span>${v}</span></div>`).join('')}</div>`;
  }
  if (sec.config) h += `<h2>Configuración de la prueba</h2><div class="grid2">${reportTraces(m).map(w => `<div class="kv"><b>${w} nm — IOR / retrodispersión</b><span>${st.ior[w].toFixed(6)} / ${st.rbs[w].toFixed(2)} dB</span></div>`).join('')}${[['Factor helicoidal', st.helix.toFixed(2) + ' %'], ['Umbral pérdida por empalme', st.det.splice.toFixed(3) + ' dB'], ['Umbral de reflectancia', st.det.refl.toFixed(1) + ' dB'], ['Umbral de final de fibra', st.det.eof.toFixed(3) + ' dB'], ['Pérdida delta por macrocurvatura', st.macro.enabled ? st.macro.delta.toFixed(3) + ' dB' : 'desactivada']].map(([k, v]) => `<div class="kv"><b>${k}</b><span>${v}</span></div>`).join('')}</div>`;
  h += `<p style="margin-top:20px;color:#666;font-size:10px">Generado por el simulador OTDR MaxTester 700B · ${new Date().toLocaleString('es')}</p></body></html>`;
  return h;
}
function reportXML(m) {
  const st = m.settings, id = m.ident || {}; const x = (s) => esc(s ?? '');
  let o = `<?xml version="1.0" encoding="UTF-8"?>\n<OTDRReport file="${x(m.name || proposedName())}" date="${x(m.date)}" status="${globalStatus(m)}">\n  <Identification>${IDENT_FIELDS.map(([k]) => `<${k}>${x(id[k])}</${k}>`).join('')}<comments>${x(id.comments)}</comments></Identification>\n  <Unit model="${DEVICE.model}" serial="${DEVICE.serial}" calibration="${DEVICE.calib}"/>\n`;
  for (const wl of reportTraces(m)) {
    const tr = m.traces[wl]; const { rows, span } = buildRows(tr, st, true);
    o += `  <Trace wavelength="${wl}" range_km="${tr.range}" pulse_ns="${tr.pulse}" duration_s="${Math.round(tr.elapsed)}" ior="${st.ior[wl]}" status="${span.status}">\n    <Span length_km="${span.len.toFixed(4)}" loss_dB="${span.loss.toFixed(3)}" orl_dB="${span.orl.toFixed(1)}"/>\n    <Events>\n`;
    for (const r of rows) o += r.kind === 'section' ? `      <Section length_km="${r.len.toFixed(4)}" loss_dB="${r.loss.toFixed(3)}" attenuation_dBkm="${r.att.toFixed(3)}" fail="${!!r.fail.att}"/>\n` : `      <Event number="${r.num ?? ''}" type="${r.ev.type}" position_km="${r.pos.toFixed(4)}" loss_dB="${r.ev.loss != null ? r.ev.loss.toFixed(3) : ''}" reflectance_dB="${r.ev.refl != null ? r.ev.refl.toFixed(1) : ''}" fail="${!!(r.fail.loss || r.fail.refl)}" comment="${x(r.ev.comment)}"/>\n`;
    o += '    </Events>\n  </Trace>\n';
  }
  o += `  <Macrobends>${m.macros.map(mb => `<Macrobend position_km="${mb.pos.toFixed(4)}" delta_dB="${mb.delta.toFixed(3)}"/>`).join('')}</Macrobends>\n</OTDRReport>\n`;
  return o;
}
export async function generateReport(fromSave) {
  const m = S.meas;
  if (!m || m.rt || !Object.values(m.traces).some(t => t.analysis)) return msgBox('No hay ninguna medición analizada para generar un informe.');
  const base = (m.name || proposedName()).replace(/\.(trc|sor)$/i, '');
  let name = `${base}.${S.prefs.repType === 'XML' ? 'xml' : 'pdf'}`, type = S.prefs.repType;
  if (!fromSave) {
    const r = await openDialog({
      title: 'Guardar como — Informe', width: 470,
      html: `<div class="form-grid"><label>Nombre de archivo</label><input type="text" id="rp_name" value="${esc(base)}"><label>Tipo</label><select id="rp_type"><option value="PDF">PDF (.pdf)</option><option value="XML">XML (.xml)</option></select></div><p class="note-small" style="margin-top:8px">PDF: se abre el informe en una ventana nueva; use «Imprimir / Guardar como PDF».</p>`,
      onOpen: (box) => { box.querySelector('#rp_type').value = S.prefs.repType; },
      buttons: [{ label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }],
    });
    if (r.value !== 'ok') return;
    type = val(r.box, 'rp_type'); name = `${val(r.box, 'rp_name').trim() || base}.${type === 'XML' ? 'xml' : 'pdf'}`;
  }
  if (type === 'XML') { download(name, reportXML(m), 'application/xml'); toast(`Informe XML generado: ${name}`); emit('report', { name, type }); return; }
  emit('report', { name, type });
  const html = reportHTML(m);
  const w = window.open('', '_blank');
  if (w) { w.document.open(); w.document.write(html); w.document.close(); toast(`Informe generado: ${name}`); }
  else { download(name.replace(/\.pdf$/, '.html'), html, 'text/html'); toast('Ventana emergente bloqueada: informe descargado como HTML'); }
}

