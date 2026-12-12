window.addEventListener('DOMContentLoaded', () => {
  const views = {
    clocking: ['clockDetailsModal', renderClockHistoryDetail],
    ot: ['otDetailsModal', renderOtHistoryDetail],
    feedback: ['feedbackDetailsModal', renderFeedbackHistoryDetail]
  };

  function workflow(kind, id) {
    const fields = attendanceHistoryFields[kind][id];
    if (kind === 'ot') {
      const [status, employee, supervisor, submittedAt] = fields;
      return attendanceApprovalWorkflow({ ...fields[18], status, employee, supervisor, submittedAt, comments: fields[17] }, true);
    }
    const [record, employee] = fields;
    if (typeof record === 'string') {
      return attendanceApprovalWorkflow({ ...fields[9], status: record, employee: fields[6] || employee, submittedAt: fields[7], comments: fields[8] }, true);
    }
    return attendanceApprovalWorkflow({ ...record, status: record.statusLabel, employee: fields[4] || employee,
      submittedAt: record.submittedDate, actionDate: record.approvedDate || record.declinedDate, comments: fields[5] }, true);
  }

  for (const card of document.querySelectorAll('.history-card-item[data-history-link], .history-card-item[data-history-kind]')) {
    const [kind, id] = card.hash ? card.hash.slice(1).split('/').slice(1) : [card.dataset.historyKind, card.dataset.historyId];
    const fields = attendanceHistoryFields[kind]?.[id];
    if (!fields) continue;
    if (kind === 'ot') {
      const [startTime, endTime] = fields.slice(7, 9);
      const fact = document.createElement('div');
      const label = document.createElement('dt');
      const value = document.createElement('dd');
      label.textContent = 'Time Range';
      value.textContent = startTime || endTime ? `${startTime || '—'} – ${endTime || '—'}` : '—';
      fact.append(label, value);
      card.querySelector('.ot-plan-history-facts').firstElementChild.after(fact);
    }
    const header = card.querySelector('.history-card-header');
    const actions = header.querySelector('.attendance-history-card-end') || header;
    actions.querySelector('.fa-chevron-right')?.remove();
    const options = { details: trigger => HistoryRecordPage.open(kind, id, trigger),
      workflow: kind === 'clocking' ? undefined : () => workflow(kind, id) };
    if (card.matches('a')) {
      card.setAttribute('aria-label', 'Request options for ' + id);
      card.setAttribute('aria-haspopup', 'dialog');
      HistoryRecordPage.bindOptions(card, options);
      actions.append(HistoryRecordPage.menuIcon());
      continue;
    }
    const menu = HistoryRecordPage.menuButton(options);
    menu.setAttribute('aria-label', 'Request options for ' + id);
    actions.append(menu);
    card.addEventListener('click', event => {
      if (!event.target.closest('button, a')) HistoryRecordPage.options({ ...options, trigger: menu });
    });
    const submit = card.querySelector('.history-submit-btn');
    submit?.addEventListener('click', () => HistoryRecordPage.open(kind, id, submit));
  }

  HistoryRecordPage.register((kind, id) => {
    if (!Object.hasOwn(views, kind) || !Object.hasOwn(attendanceHistoryFields[kind], id)) return;
    const [pageId, render] = views[kind];
    const tab = document.getElementById('tab' + kind[0].toUpperCase() + kind.slice(1));
    if (!tab.classList.contains('active')) switchMainTab(kind);
    render(id, ...attendanceHistoryFields[kind][id]);
    return document.getElementById(pageId);
  });
});
