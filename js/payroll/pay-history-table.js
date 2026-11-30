function initPayHistoryTable(kind) {
  const table = document.querySelector('.bonus-data-table');
  const columns = Array.from(table.tHead.rows[0].cells, cell => cell.textContent.trim());
  const rows = Array.from(table.tBodies[0].rows);
  const exportRows = [columns];
  const records = new Map();
  const page = document.getElementById('historyAuditPage');
  const heading = document.getElementById('historyAuditTitle');
  const content = document.getElementById('payHistoryContent');
  const auditTitle = heading.textContent;
  const pageName = document.querySelector('.bonus-title-main').textContent;
  const employee = document.querySelector('.bonus-user-name').textContent.trim();

  for (const row of rows) {
    const values = Array.from(row.cells, cell => cell.textContent.trim());
    exportRows.push(values);
    const key = values[0];
    const fields = columns.map((label, index) => [label, values[index]]);
    if (kind === 'salary') {
      const [pay, adjustment] = row.cells[3].children;
      fields[3][1] = pay.textContent.trim();
      fields.push(['Pay Adjustment', adjustment.textContent.trim()]);
    }
    records.set(key, fields);

    const link = document.createElement('a');
    link.className = 'pay-history-key';
    link.dataset.historyLink = '';
    link.href = HistoryRecordPage.href(kind, key);
    link.setAttribute('aria-label', 'Request options for ' + pageName + ', ' + key);
    link.append(key, HistoryRecordPage.menuIcon());
    row.cells[0].replaceChildren(link);
    HistoryRecordPage.bindOptions(link, {});
    row.addEventListener('click', event => {
      if (!event.target.closest('a, button') && !window.getSelection()?.toString()) link.click();
    });
  }

  document.getElementById(kind + 'HistoryTotalRecords').textContent = String(rows.length);
  HistoryRecordPage.register((recordKind, id) => {
    if (recordKind === 'audit' && id === 'log') {
      heading.textContent = auditTitle;
      content.textContent = rows.length + ' records reviewed for ' + employee + '. Last opened ' + new Date().toLocaleString();
      return page;
    }
    if (recordKind !== kind || !records.has(id)) return;
    heading.textContent = pageName + ' Details';
    const name = document.createElement('h2');
    name.className = 'pay-history-employee';
    name.textContent = employee;
    const details = document.createElement('dl');
    details.className = 'pay-history-fields';
    for (const [label, value] of records.get(id)) {
      const field = document.createElement('div');
      const term = document.createElement('dt');
      const data = document.createElement('dd');
      term.textContent = label;
      data.textContent = value;
      field.append(term, data);
      details.append(field);
    }
    content.replaceChildren(name, details);
    return page;
  });
  return exportRows;
}
