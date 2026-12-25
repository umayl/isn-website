// Scrubbers. Every frame was read by the reference reader when the site was
// built; moving the slider only shows them. Without this script, each
// instrument shows the reading at its starting coordinate, and the slider
// stays hidden.

function valueText(f) {
  const rows = f.rows.map((r) => `${r.k ? `${r.k} ` : ''}${r.v}${r.l ? `, ${r.l}` : ''}`).join('; ');
  return `t = ${f.t}: ${rows}`;
}

function readoutRow(f, r) {
  const div = document.createElement('div');
  if (r.k) div.dataset.key = r.k;
  const dt = document.createElement('dt');
  dt.textContent = r.k ?? (f.gap ? 'reading' : 'value');
  const dd = document.createElement('dd');
  const v = document.createElement('code');
  v.className = 'nt';
  v.textContent = r.v;
  const l = document.createElement('small');
  l.textContent = r.l;
  dd.append(v, ' ', l);
  div.append(dt, dd);
  return div;
}

for (const fig of document.querySelectorAll('[data-instrument]')) {
  const data = JSON.parse(fig.querySelector('script[data-frames]').textContent);
  const input = fig.querySelector('.scrub input');
  const body = fig.querySelector('.instrument-body');
  const out = fig.querySelector('.readout');
  const cursor = fig.querySelector('.cursor b');
  const lines = [...fig.querySelectorAll('.code .ln')];
  const scopes = [...fig.querySelectorAll('.scopes .row')];

  const show = (i) => {
    const f = data.frames[i];
    body.style.setProperty('--x', String(f.x));
    cursor.textContent = `${f.t}ₜ`;
    out.querySelector('[data-t]').textContent = `${f.t}ₜ`;
    out.querySelector('dl').replaceChildren(...f.rows.map((r) => readoutRow(f, r)));
    for (const l of lines) l.classList.toggle('is-won', f.won.includes(Number(l.dataset.line)));
    for (const r of scopes) r.classList.toggle('is-active', f.e.includes(Number(r.dataset.entry)));
    input.setAttribute('aria-valuetext', valueText(f));
  };

  input.addEventListener('input', () => show(Number(input.value)));
  input.value = String(data.start);
  fig.querySelector('.scrub').hidden = false;
}
