// Shared organization filters for employee, vacancy and attendance reports.
window.initHeadcountFilter = function ({ chart, records, statuses, statusLabel = 'Status', count = () => 1, onApply }) {
  const fields = {
    company: 'Company', branch: 'Branch', division: 'Division', department: 'Department',
    section: 'Section', costCenter: 'Cost Center', grade: 'Grade'
  };
  const analyses = { ...(statuses?.length && { status: statusLabel }), job: 'Job', ...fields };
  const colors = ['#14b8a6', '#475569', '#3b82f6', '#ec4899', '#f59e0b', '#65a30d', '#d946ef', '#6366f1', '#0891b2', '#be123c', '#a16207',
    '#7c3aed', '#047857', '#ea580c', '#1e40af', '#84cc16', '#9d174d', '#06b6d4', '#9333ea', '#0f766e'];

  chart.insertAdjacentHTML('afterbegin', `
    <div class="staff-list-filter-summary filter-summary-bar">
      <div><small>Current Filter</small><strong id="headcountFilterSummary"></strong></div>
      <button type="button" aria-label="Open filter" aria-haspopup="dialog" aria-controls="headcountFilterOverlay">
        <i class="fa-solid fa-sliders" aria-hidden="true"></i>
      </button>
    </div>`);
  const trigger = chart.querySelector('[aria-controls="headcountFilterOverlay"]');
  const summary = chart.querySelector('#headcountFilterSummary');
  const overlay = document.createElement('div');
  overlay.id = 'headcountFilterOverlay';
  overlay.className = 'staff-list-filter-overlay standard-filter-sheet';
  overlay.hidden = true;
  overlay.innerHTML = `
    <form class="staff-list-filter-panel standard-filter-panel" data-standard-filter-ready="true" role="dialog" aria-modal="true" aria-labelledby="headcountFilterTitle">
      <div class="standard-filter-handle" aria-hidden="true"></div>
      <header class="standard-filter-header">
        <h2 id="headcountFilterTitle">Filter</h2>
        <div class="standard-filter-header-actions">
          <button type="reset" class="standard-filter-reset"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i><span>Reset</span></button>
          <button type="button" class="standard-filter-close" aria-label="Close filter"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
      </header>
      <div class="staff-list-filter-fields"></div>
      <footer class="standard-filter-footer"><button type="submit" class="standard-filter-apply">Apply Filter</button></footer>
    </form>`;
  chart.closest('.phone-container').append(overlay);
  const form = overlay.querySelector('form');
  const body = form.querySelector('.staff-list-filter-fields');
  for (const [key, label] of Object.entries({ ...fields, analysisOption: 'Analysis Option' })) {
    const field = document.createElement('div');
    const caption = document.createElement('label');
    const select = document.createElement('select');
    select.name = key;
    caption.htmlFor = select.id = 'headcountFilter-' + key;
    caption.textContent = label;
    if (key === 'analysisOption') {
      for (const [value, text] of Object.entries(analyses)) {
        select.add(new Option(text, value));
      }
    } else {
      select.add(new Option('- All -', ''));
      const values = new Set(records.map(row => row[key]).filter(Boolean));
      for (const value of [...values].sort()) select.add(new Option(value, value));
    }
    field.append(caption, select);
    body.append(field);
  }

  const defaults = Object.fromEntries(new FormData(form));
  let applied;
  function apply(filters) {
    applied = filters;
    const key = filters.analysisOption;
    const selected = Object.keys(fields).filter(field => filters[field]);
    const groupLabel = analyses[key];
    const scope = selected.map(field => filters[field]).join(' • ') || (statuses ? 'All Staff' : 'All Open Positions');
    summary.textContent = scope + ' • By ' + groupLabel;

    const groups = new Map();
    if (key === 'status') {
      for (const status of statuses) groups.set(status.id, { ...status, count: 0, records: [] });
    }
    let total = 0;
    for (const record of records) {
      if (!selected.every(field => record[field] === filters[field])) continue;
      const id = record[key] || 'Unspecified';
      if (!groups.has(id)) groups.set(id, { id, label: id, count: 0, records: [] });
      const group = groups.get(id);
      const amount = count(record);
      group.records.push(record);
      group.count += amount;
      total += amount;
    }
    const rows = [...groups.values()].filter(group => group.count);
    if (key !== 'status') {
      rows.sort((a, b) => a.label.localeCompare(b.label));
      rows.forEach((row, index) => { row.color = colors[index % colors.length]; });
    }
    onApply({ groupLabel, groups: rows, total });
  }

  let background = [];
  function close() {
    overlay.hidden = true;
    overlay.classList.remove('is-open');
    background.forEach(element => { element.inert = false; });
    trigger.focus({ preventScroll: true });
  }
  trigger.addEventListener('click', () => {
    for (const [key, value] of Object.entries(applied)) form.elements[key].value = value;
    background = [document.querySelector('preview-top-bar'), ...overlay.parentElement.children]
      .filter(element => element && element !== overlay && !element.inert);
    background.forEach(element => { element.inert = true; });
    overlay.hidden = false;
    overlay.classList.add('is-open');
    body.scrollTop = 0;
    form.elements.company.focus({ preventScroll: true });
  });
  form.querySelector('.standard-filter-close').addEventListener('click', close);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key !== 'Tab') return;
    const first = form.elements[0];
    const last = form.elements[form.elements.length - 1];
    if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
  });
  form.addEventListener('reset', () => { apply(defaults); close(); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    apply(Object.fromEntries(new FormData(form)));
    close();
  });
  apply(defaults);
};
