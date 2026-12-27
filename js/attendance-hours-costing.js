(() => {
  const source = window.HOURS_COSTING_REPORT;
  if (!source) return;
  const defaults = { keyword: '', from: source.from, to: source.to, costingType: 'Total Work hours', costCenter: 'all' };
  const fields = { keyword: 'filterKeywordInput', from: 'filterStartDateInput', to: 'filterEndDateInput', costingType: 'filterCostingTypeSelect', costCenter: 'filterCostCenterSelect' };
  const modal = document.getElementById('highlightFilterModal');
  const form = document.getElementById('highlightFilterForm');
  const content = document.querySelector('.main-content');
  const reportView = document.getElementById('costingReportView');
  const chartView = document.getElementById('costingChartView');
  const viewChart = document.getElementById('costingViewChart');
  const breakdown = document.getElementById('costingBreakdown');
  const exportPdf = document.getElementById('costingExportPdf');
  const exportExcel = document.getElementById('costingExportExcel');
  const filterSummary = document.getElementById('highlightFilterSummaryText');
  const colors = ['#7c3aed', '#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#06b6d4'];
  const dateText = value => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
  const amountText = value => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const moneyText = value => 'RM ' + amountText(value);
  let applied = { ...defaults };
  let records = [];
  let totalCents = 0;
  let returnFocus = null;
  let previousOverflow = '';

  function renderReport() {
    const keyword = applied.keyword.toLowerCase();
    records = source.records.filter(row => (!keyword || row.name.toLowerCase().includes(keyword) || ('#' + row.empNo).toLowerCase().includes(keyword))
      && row.dateISO >= applied.from && row.dateISO <= applied.to
      && row.costingType === applied.costingType
      && (applied.costCenter === 'all' || row.costCenter === applied.costCenter));
    const body = document.getElementById('employeeCostingList');
    body.replaceChildren();
    for (const record of records) {
      const row = body.insertRow();
      row.className = 'emp-card';
      row.insertCell().textContent = dateText(record.dateISO);
      const employee = row.insertCell();
      const name = document.createElement('div');
      name.className = 'emp-card-name';
      name.textContent = record.name;
      employee.append(name);
      const amount = row.insertCell();
      amount.className = 'hours-number';
      amount.textContent = moneyText(record.costVal);
    }
    if (!records.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 3;
      cell.className = 'attendance-report-empty';
      cell.textContent = 'No records match the current filter.';
    }
    totalCents = records.reduce((total, row) => total + Math.round(row.costVal * 100), 0);
    document.getElementById('totalRecordsVal').textContent = records.length;
    document.getElementById('totalCostVal').textContent = moneyText(totalCents / 100);
    for (const button of [viewChart, exportPdf, exportExcel]) button.disabled = !records.length;
    const summary = [dateText(applied.from) + ' – ' + dateText(applied.to), applied.costingType, applied.costCenter === 'all' ? 'All Cost Centers' : applied.costCenter];
    if (applied.keyword) summary.unshift('“' + applied.keyword + '”');
    filterSummary.textContent = summary.join(' • ');
  }

  function renderChart() {
    const dimension = breakdown.value;
    const title = breakdown.selectedOptions[0].textContent;
    const groups = new Map();
    for (const row of records) {
      const key = row[dimension];
      if (!groups.has(key)) {
        const label = dimension === 'empNo' ? row.name : dimension === 'dateISO' ? dateText(key) : key;
        groups.set(key, { key, label, cents: 0 });
      }
      groups.get(key).cents += Math.round(row.costVal * 100);
    }
    const items = [...groups.values()].sort((a, b) => dimension === 'dateISO' ? a.key.localeCompare(b.key) : b.cents - a.cents);
    document.getElementById('costingChartTitle').textContent = 'Cost by ' + title.toLowerCase();
    document.getElementById('costingGroupLabel').textContent = title.toUpperCase();
    document.getElementById('costingChartScope').textContent = filterSummary.textContent;
    document.getElementById('costingChartTotal').textContent = amountText(totalCents / 100);
    const segments = document.getElementById('costingSegments');
    const legend = document.getElementById('costingLegend');
    segments.replaceChildren();
    legend.replaceChildren();
    let offset = 0;
    items.forEach((item, index) => {
      const color = colors[index] || 'hsl(' + (index * 137.5 % 360) + ' 65% 45%)';
      const share = totalCents ? item.cents * 100 / totalCents : 0;
      if (share) {
        const arc = segments.previousElementSibling.cloneNode(false);
        arc.setAttribute('stroke', color);
        arc.setAttribute('stroke-dasharray', share + ' ' + (100 - share));
        arc.setAttribute('stroke-dashoffset', -offset);
        segments.append(arc);
        offset += share;
      }
      const line = document.createElement('div');
      line.className = 'hours-highlight-legend-row';
      const label = document.createElement('span');
      label.className = 'hours-highlight-legend-label';
      const dot = document.createElement('i');
      dot.className = 'hours-highlight-legend-dot';
      dot.style.background = color;
      label.append(dot, item.label);
      const cost = document.createElement('span');
      cost.textContent = amountText(item.cents / 100);
      const percent = document.createElement('span');
      percent.textContent = share.toFixed(2) + '%';
      line.append(label, cost, percent);
      legend.append(line);
    });
  }

  function showChart(open) {
    if (open) renderChart();
    reportView.hidden = open;
    chartView.hidden = !open;
    content.scrollTop = 0;
    (open ? breakdown : viewChart).focus({ preventScroll: true });
  }

  viewChart.addEventListener('click', () => showChart(true));
  breakdown.addEventListener('change', renderChart);
  document.getElementById('costingBack').addEventListener('click', () => {
    if (chartView.hidden) window.location.href = 'team.html';
    else showChart(false);
  });
  exportPdf.addEventListener('click', () => window.print());
  exportExcel.addEventListener('click', () => {
    window.PeopleHcmHighlightExport.downloadCsv('hours-costing.csv', [
      ['Date', 'Emp No.', 'Name', 'Cost Center', 'Costing Type', 'Amount (RM)'],
      ...records.map(row => [row.dateISO, row.empNo, row.name, row.costCenter, row.costingType, row.costVal.toFixed(2)])
    ]);
  });

  function showFilter(open) {
    if (open) {
      returnFocus = document.activeElement;
      previousOverflow = content.style.overflowY;
      content.style.overflowY = 'hidden';
      for (const [key, id] of Object.entries(fields)) {
        const field = document.getElementById(id);
        field.setCustomValidity('');
        field.value = applied[key];
      }
    } else {
      content.style.overflowY = previousOverflow;
    }
    modal.hidden = !open;
    for (const child of document.querySelector('.phone-container').children) {
      if (child !== modal) child.inert = open;
    }
    if (open) document.getElementById(fields.keyword).focus();
    else if (returnFocus?.isConnected) returnFocus.focus();
  }

  window.openHighlightFilterModal = () => showFilter(true);
  window.closeHighlightFilterModal = event => { if (!event || event.target === event.currentTarget) showFilter(false); };
  window.resetHighlightFilterModal = () => { applied = { ...defaults }; renderReport(); showFilter(false); };
  for (const value of [...new Set(source.records.map(row => row.costCenter))].sort()) {
    document.getElementById(fields.costCenter).add(new Option(value, value));
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const from = document.getElementById(fields.from), to = document.getElementById(fields.to);
    to.setCustomValidity(to.value < from.value ? 'End date must be on or after the start date.' : '');
    if (!form.reportValidity()) return;
    for (const [key, id] of Object.entries(fields)) applied[key] = document.getElementById(id).value.trim();
    renderReport();
    showFilter(false);
    content.scrollTop = 0;
  });
  form.addEventListener('input', () => document.getElementById(fields.to).setCustomValidity(''));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !chartView.hidden) showChart(false);
    if (modal.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); showFilter(false); }
    if (event.key === 'Tab') {
      const controls = [...modal.querySelectorAll('button, input, select')];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  renderReport();
})();
