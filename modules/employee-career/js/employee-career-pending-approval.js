(() => {
  const $ = id => document.getElementById(id);
  const actions = [['approve', 'Approve'], ['resubmit', 'Resubmit'], ['reject', 'Reject']];
  const records = (window.EMPLOYEE_CAREER_PENDING_DATA || []).map(item => ({ ...item, status: item.status || 'pending' }));
  const selected = new Set();
  const cvRemarkDrafts = new Map();
  let category = '';
  let visible = [];
  let filter;
  let currentId;
  let sheet;
  let opener;
  let background = [];
  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = String(text);
    return element;
  };
  const icon = name => { const element = node('i', 'fa-solid ' + name); element.setAttribute('aria-hidden', 'true'); return element; };
  const date = value => { const iso = window.PendingApprovalFilter.toISO(value); return iso ? iso.split('-').reverse().join('/') : (value || '—'); };
  const current = () => records.find(item => item.id === currentId);
  function identity(name, empNo, position) {
    const element = node('div', 'payroll-employee-copy');
    element.append(node('strong', 'employee-name', name || 'Employee'));
    if (empNo) element.append(node('span', 'employee-id', formatEmployeeNumber(empNo)));
    if (position) element.append(node('div', 'career-pending-note', position));
    return element;
  }
  function detailActionButtons(engagementDetails) {
    const grid = node('div', 'pending-action-grid');
    const entries = engagementDetails ? [['approve', 'Approve'], ['resubmit', 'Resubmit'], ['cancel', 'Cancel'], ['reject', 'Reject']] : actions;
    grid.dataset.actionCount = String(entries.length);
    if (engagementDetails) {
      grid.classList.add('detail-popout-actions');
      grid.style.setProperty('--detail-action-count', String(entries.length));
    }
    entries.forEach(([action, label]) => {
      const button = node('button', 'action-btn-' + action);
      button.type = 'button';
      if (action === 'cancel') button.setAttribute('data-approval-back', '');
      else button.dataset.careerApprovalAction = action;
      button.append(node('span', '', label));
      grid.append(button);
    });
    return grid;
  }
  function updateSelection() {
    $('careerPendingSelectAll').checked = visible.length > 0 && visible.every(item => selected.has(item.id));
    $('careerPendingSelectAll').indeterminate = selected.size > 0 && !$('careerPendingSelectAll').checked;
    $('careerPendingSelectAll').disabled = !visible.length;
    $('careerPendingSelectedCount').textContent = String(selected.size);
    $('careerPendingBulk').hidden = !selected.size;
    $('careerPendingBulk').querySelector('bulk-approval-actions').syncWithQueue($('careerPendingQueue'));
  }
  function renderCard(item) {
    const isEngagement = item.type === 'Staff Engagement';
    const isCV = item.type === 'CV Change Request';
    const card = node('article', 'approval-request-card');
    if (isCV) card.classList.add('cv-request-approval-card');
    card.dataset.approvalId = item.id;
    card.dataset.careerRequestId = item.id;
    const header = node('header', 'payroll-approval-card-header');
    const checkbox = node('input', 'approval-card-checkbox');
    checkbox.type = 'checkbox';
    checkbox.checked = selected.has(item.id);
    checkbox.setAttribute('aria-label', `Select ${item.reference || item.id} for ${item.employeeName}`);
    checkbox.addEventListener('change', () => { if (checkbox.checked) selected.add(item.id); else selected.delete(item.id); updateSelection(); });
    const menu = node('button', 'three-dots-btn');
    menu.type = 'button';
    menu.setAttribute('aria-label', `Request options for ${item.employeeName}`);
    menu.setAttribute('aria-haspopup', 'dialog');
    menu.append(icon('fa-ellipsis-vertical'));
    menu.addEventListener('click', () => { currentId = item.id; openSheet('careerPendingMenu', menu); });
    const employee = employeeCardHeading.text(item.empNo, item.employeeName);
    const heading = identity(employee, null, isCV || isEngagement ? null : item.position);
    const status = node('span', 'payroll-approval-status', 'Pending Approval');
    if (isCV) status.prepend(icon('fa-paper-plane'));
    header.append(checkbox, heading, status, menu);
    const body = node('div', 'approval-card-body payroll-approval-card-body');
    const review = PendingApprovalPage.link(item.id);
    review.classList.add('career-pending-review');
    review.setAttribute('aria-label', `View ${item.type || 'request'} details for ${item.employeeName}`);
    let details = isEngagement
      ? [['Interview Date', date(item.interviewDate)], ['Recommendation', item.recommendation]]
      : [['Reference #', item.reference || item.id]];
    if (isCV) {
      const {total, affectedSections} = window.EmployeeCareerCVHistoryDetails.changeSummary(item);
      details = [['Total Changes', total], ['Sections Affected', affectedSections.join(', ') || 'None']];
    }
    review.append(createApprovalCardDetails([['Submit Date', date(item.submitDate)], ...details]));
    body.append(review);
    body.append(createApprovalCardActions('careerApprovalAction'));
    card.append(header, body);
    return card;
  }
  function render() {
    const focused = document.activeElement;
    const focusedCard = focused?.closest('[data-career-request-id]');
    visible = records.filter(item => item.status === 'pending' && (!category || item.type === category) && filter.matches({ keyword: `${item.employeeName} ${item.empNo} ${item.reference || item.id} ${item.type}`, startDate: item.startDate || item.submitDate, endDate: item.endDate || item.submitDate, submittedAt: item.submitDate }));
    const ids = new Set(visible.map(item => item.id));
    [...selected].forEach(id => { if (!ids.has(id)) selected.delete(id); });
    $('careerPendingQueue').replaceChildren(...visible.map(renderCard));
    const isCV = category === 'CV Change Request';
    const panel = $('careerPendingPanel');
    panel.classList.toggle('cv-approval-list', isCV);
    panel.querySelector('.payroll-pending-list-heading').classList.toggle('record-summary-card', isCV);
    const cvCount = panel.querySelector('.cv-approval-record-count');
    cvCount.hidden = !isCV;
    $('careerPendingCountHeading').hidden = isCV;
    if (isCV) window.PeopleHcmRecordSummary.renderCount(cvCount, visible.length);
    $('careerPendingCount').textContent = String(visible.length);
    $('careerPendingEmpty').hidden = visible.length > 0;
    $('careerPendingEmptyText').textContent = records.some(item => item.status === 'pending') ? 'Try another request type or filter.' : 'Employee & Career requests awaiting review will appear here.';
    updateSelection();
    if (focusedCard && !focused.isConnected) {
      const replacement = [...$('careerPendingQueue').children].find(card => card.dataset.careerRequestId === focusedCard.dataset.careerRequestId);
      const selector = focused.dataset.careerApprovalAction ? `[data-career-approval-action="${focused.dataset.careerApprovalAction}"]` : focused.matches('.three-dots-btn') ? '.three-dots-btn' : focused.matches('.approval-card-checkbox') ? '.approval-card-checkbox' : '.career-pending-review';
      (replacement?.querySelector(selector) || $('careerPendingFilterTrigger')).focus({ preventScroll: true });
    }
  }
  function closeSheet(restore = true) {
    if (!sheet) return;
    sheet.hidden = true;
    sheet.classList.remove('active');
    background.forEach(element => { element.inert = false; });
    background = [];
    sheet = null;
    if (restore) (opener?.isConnected ? opener : $('careerPendingFilterTrigger')).focus({ preventScroll: true });
  }
  function openSheet(id, trigger) {
    const returnTarget = sheet ? opener : document.activeElement;
    closeSheet(false);
    opener = trigger || returnTarget;
    sheet = $(id);
    background = [...sheet.parentElement.children].filter(element => element !== sheet && !element.inert);
    background.forEach(element => { element.inert = true; });
    sheet.hidden = false;
    sheet.classList.add('active');
    sheet.querySelector('button').focus({ preventScroll: true });
  }
  function remarksControl(item) {
    const comments = node('textarea', 'payroll-approval-comments');
    comments.id = 'careerPendingComments';
    comments.setAttribute('aria-label', 'Approver Remarks');
    comments.placeholder = 'Add remarks for this decision';
    comments.value = item.approverRemarks || '';
    return comments;
  }
  function engagementAttachments(attachments) {
    if (!attachments?.length) return node('span', '', 'No attachments');
    const files = node('div', 'payroll-approval-files');
    attachments.forEach(attachment => {
      let url;
      try {
        const candidate = new URL(attachment.url, location.href);
        const modulePath = new URL('../', location.href).pathname;
        if (attachment.url && (['http:', 'https:'].includes(candidate.protocol)
          || (location.protocol === 'file:' && candidate.protocol === 'file:' && candidate.pathname.startsWith(modulePath)))) url = candidate.href;
      } catch { /* Unavailable attachments remain plain text. */ }
      const file = node(url ? 'a' : 'span', 'payroll-approval-file');
      if (url) {
        file.href = url;
        file.target = '_blank';
        file.rel = 'noopener noreferrer';
        file.download = attachment.name || 'attachment';
        file.setAttribute('aria-label', `Download attachment ${attachment.name || 'Attachment'}`);
      }
      file.append(icon('fa-paperclip'), node('span', '', attachment.name || 'Attachment'));
      files.append(file);
    });
    return files;
  }
  function engagementField(label, value) {
    const field = node('div', 'employee-career-field');
    const control = node('div', 'employee-career-control');
    control.append(value instanceof Node ? value : String(value == null || value === '' ? '—' : value));
    field.append(node('span', 'employee-career-label', label), control);
    return field;
  }
  function renderEngagementDetails(item, body) {
    const form = node('div', 'employee-career-form-card career-pending-engagement-form');
    const documentInfo = node('section', 'employee-career-form-section');
    const submitDate = recordSubmitDate.form(item.submitDate);
    submitDate.classList.add('employee-career-field');
    documentInfo.append(
      node('h2', 'form-section-heading', 'Document Information'),
      engagementField('Document Reference', item.reference || item.id),
      engagementField('Document Status', recordReviewStatusLabel(item.documentStatus || item.status)),
      submitDate
    );

    const employee = node('section', 'employee-career-form-section');
    employee.append(
      node('h2', 'form-section-heading', 'Employee Details'),
      engagementField('Employee No.', formatEmployeeNumber(item.empNo)),
      engagementField('Name', item.employeeName),
      engagementField('Position', item.position)
    );

    const submitter = node('section', 'employee-career-form-section');
    submitter.append(
      node('h2', 'form-section-heading', 'Submitter Details'),
      engagementField('Employee No.', formatEmployeeNumber(item.submitterNo || item.submitterEmpNo)),
      engagementField('Name', item.submitterName || item.submitterEmpName)
    );

    const details = node('section', 'employee-career-form-section');
    details.append(node('h2', 'form-section-heading', 'Engagement Details'));
    if (item.intervieweeNo) details.append(engagementField('Interviewee No.', formatEmployeeNumber(item.intervieweeNo)));
    if (item.intervieweePosition) details.append(engagementField('Interviewee Position', item.intervieweePosition));
    details.append(
      engagementField('Interview Date', date(item.interviewDate)),
      engagementField('Positive Feedback', item.positiveFeedback),
      engagementField('Negative Feedback', item.negativeFeedback),
      engagementField('Flight Risk', item.flightRisk),
      engagementField('Recommendation', item.recommendation),
      engagementField('Mitigation Action', item.mitigationAction),
      engagementField('Remarks', item.remarks),
      engagementField('Attachments', engagementAttachments(item.attachments))
    );
    form.append(documentInfo, submitter, employee, details);

    const remarks = node('section', 'detail-popout-comments approval-comments-card');
    const label = node('label', '', 'Approver Remarks');
    label.htmlFor = 'careerPendingComments';
    const comments = remarksControl(item);
    comments.classList.add('detail-popout-comment-control');
    comments.placeholder = 'Add approver action comments (optional)...';
    remarks.append(label, comments);
    body.append(form, remarks);
  }
  function renderDetails(item, sectionKey) {
    const isEngagement = item.type === 'Staff Engagement';
    const overlay = $('careerPendingDetails');
    const footer = $('careerPendingDetailsActions');
    footer.classList.toggle('detail-popout-footer', isEngagement);
    footer.hidden = Boolean(sectionKey);
    $('careerPendingDetailsTitle').textContent = sectionKey ? window.EmployeeCareerCVHistoryDetails.sectionTitle(sectionKey) : item.approvalTitle || `${item.type || 'Request'} Approval`;
    overlay.querySelector('[data-approval-back]').setAttribute('aria-label', sectionKey ? 'Back to CV Change Request Approval' : 'Back to pending approvals');
    const body = overlay.querySelector('.payroll-approval-details-body');
    body.replaceChildren();
    const isProfile = item.type === 'CV Change Request';
    overlay.classList.toggle('change-request-page', isProfile);
    overlay.classList.toggle('cv-history-mobile-sheet', isProfile);
    body.classList.toggle('career-pending-cv-details', isProfile);
    body.classList.toggle('career-pending-record-details', !isProfile);
    if (isProfile) {
      const cv = window.EmployeeCareerCVHistoryDetails;
      if (sectionKey) {
        body.innerHTML = cv.renderSection(item, sectionKey, {review: true});
      } else {
        const iso = window.PendingApprovalFilter.toISO(item.submitDate);
        const submitted = iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}) : date(item.submitDate);
        body.innerHTML = cv.render(item, recordDetailStatus.html(item.documentStatus || 'Submitted'), submitted, {
          sectionHref: key => PendingApprovalPage.href('details', item.id, key), editableRemarks: true
        });
        const comments = body.querySelector('.cv-history-remarks textarea');
        comments.id = 'careerPendingComments';
        if (cvRemarkDrafts.has(item.id)) comments.value = cvRemarkDrafts.get(item.id);
        comments.addEventListener('input', () => cvRemarkDrafts.set(item.id, comments.value));
      }
    } else if (isEngagement) {
      renderEngagementDetails(item, body);
    } else {
      const table = node('table', 'payroll-approval-table');
      table.id = 'careerPendingDetailsTable';
      const tbody = node('tbody');
      const detailFields = [
        ['Employee', identity(item.employeeName, item.empNo, item.position)],
        ['Type', item.type],
        ...(item.details || []),
        ['Approver Remarks', remarksControl(item)]
      ];
      detailFields.forEach(([label, value]) => {
        const row = node('tr');
        const heading = node('th', '', label);
        heading.scope = 'row';
        const cell = node('td');
        cell.append(value instanceof HTMLElement ? value : document.createTextNode(value == null || value === '' ? '—' : String(value)));
        row.append(heading, cell);
        tbody.append(row);
      });
      recordSubmitDate.prepend(tbody, item.submitDate);
      table.append(tbody);
      body.append(table);
    }
    footer.replaceChildren(...(sectionKey ? [] : [detailActionButtons(isEngagement)]));
    body.scrollTop = 0;
    body.querySelector('.cv-history-detail-scroll')?.scrollTo(0, 0);
  }
  function renderWorkflow(item) {
    window.PQWorkflow.render($('careerPendingWorkflowBody'), EmployeeCareerApprovalWorkflow.model(item, item.type, 'Awaiting Approval'));
  }
  function decide(action, ids) {
    const items = records.filter(item => item.status === 'pending' && ids.includes(item.id));
    if (!items.length) { showToast('Please select at least one request.'); return; }
    const status = { approve: 'approved', resubmit: 'resubmit', reject: 'rejected' }[action];
    if (!status) return;
    const submitted = items.filter(item => item.savedCV);
    let decided = items;
    if (submitted.length) {
      try {
        const saved = CVChangeRequests.decide(submitted, {approve: 'Approved', resubmit: 'Resubmit', reject: 'Rejected'}[action]);
        decided = items.filter(item => !item.savedCV || saved.has(item.id));
      } catch {
        showToast('Could not save the decision. Please try again.');
        return;
      }
    }
    items.forEach(item => { item.status = decided.includes(item) ? status : 'closed'; selected.delete(item.id); cvRemarkDrafts.delete(item.id); });
    PendingApprovalPage.back();
    closeSheet();
    render();
    if (!decided.length) { showToast('This request has already been processed.'); return; }
    showToast(`${decided.length} ${decided.length === 1 ? 'request' : 'requests'} ${action === 'resubmit' ? 'returned for resubmission' : status}.`);
    window.dispatchEvent(new CustomEvent('employee-career-approval-change', { detail: { action, records: decided.map(item => ({ ...item })) } }));
  }
  function init() {
    const types = [...new Set([...(window.EMPLOYEE_CAREER_PENDING_CATEGORIES || []), ...records.map(item => item.type).filter(Boolean)])];
    const requestedType = new URLSearchParams(location.search).get('type');
    category = types.includes(requestedType) ? requestedType : types.find(Boolean) || 'CV Change Request';
    filter = window.PendingApprovalFilter.create('careerPendingFilter', { summaryId: 'careerPendingFilterSummary', onApply: render });
    function setCategory(type, updateUrl = true) {
      category = type;
      document.querySelector('.payroll-pending-header h1').textContent = type + ' Approval';
      selected.clear();
      $('careerPendingTabs').querySelectorAll('[role="tab"]').forEach(tab => {
        const active = tab.dataset.careerPendingType === type;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active) $('careerPendingPanel').setAttribute('aria-labelledby', tab.id);
      });
      if (updateUrl) {
        const url = new URL(location.href);
        url.searchParams.set('type', type);
        url.searchParams.set('theme', document.documentElement.dataset.theme);
        history.replaceState(null, '', url);
      }
      render();
    }
    $('careerPendingTabs').replaceChildren(...types.map((type, index) => {
      const tab = node('button', 'filter-pill', type);
      tab.id = `careerPendingTab${index}`;
      tab.type = 'button';
      tab.dataset.careerPendingType = type;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'careerPendingPanel');
      tab.addEventListener('click', () => setCategory(type));
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? types.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + types.length) % types.length;
        setCategory(types[next]);
        $(`careerPendingTab${next}`).focus();
      });
      return tab;
    }));
    $('careerPendingFilterTrigger').addEventListener('click', filter.open);
    $('careerPendingSelectAll').addEventListener('change', event => { visible.forEach(item => { if (event.target.checked) selected.add(item.id); else selected.delete(item.id); }); render(); });
    $('careerPendingViewDetails').addEventListener('click', () => PendingApprovalPage.open('details', currentId, opener));
    $('careerPendingViewWorkflow').addEventListener('click', () => PendingApprovalPage.open('workflow', currentId, opener));
    $('careerPendingBack').addEventListener('click', () => { const url = new URL($('careerPendingBack').href); url.searchParams.set('theme', document.documentElement.dataset.theme); $('careerPendingBack').href = url.href; });
    document.addEventListener('click', event => {
      if (event.target.closest('[data-close-career-sheet]') || event.target === sheet) { closeSheet(); return; }
      const sectionLink = event.target.closest('a[data-approval-section]');
      if (sectionLink && current()) {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        PendingApprovalPage.open('details', currentId, sectionLink, sectionLink.dataset.approvalSection);
        return;
      }
      const qualificationCard = event.target.closest('[data-qualification-card-toggle]');
      if (qualificationCard && window.EmployeeCareerCVHistoryDetails) {
        window.EmployeeCareerCVHistoryDetails.toggleQualificationCard($('careerPendingDetails').querySelector('.payroll-approval-details-body'), qualificationCard.dataset.qualificationCardToggle);
        return;
      }
      const button = event.target.closest('[data-career-approval-action]');
      if (button) {
        currentId = button.closest('[data-career-request-id]')?.dataset.careerRequestId || currentId;
        const comments = button.closest('#careerPendingDetails') ? $('careerPendingComments') : null;
        if (comments && current()) current().approverRemarks = comments.value;
        decide(button.dataset.careerApprovalAction, [currentId]);
      }
      const bulk = event.target.closest('[data-career-bulk-action]');
      if (bulk) decide(bulk.dataset.careerBulkAction, [...selected]);
    });
    document.addEventListener('keydown', event => {
      if (!sheet && !PendingApprovalPage.active) return;
      if (sheet && event.key === 'Escape') { event.preventDefault(); closeSheet(); }
      if (event.key === 'Tab' && sheet) {
        const controls = [...sheet.querySelectorAll('button, input, textarea, a')].filter(element => !element.disabled && element.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    setCategory(category, false);
    PendingApprovalPage.register({
      sections: true,
      render(view, id, section) {
        const item = records.find(record => record.id === id && record.status === 'pending');
        if (!item || (section && (item.type !== 'CV Change Request' || !window.EmployeeCareerCVHistoryDetails.sectionTitle(section)))) return false;
        closeSheet(false);
        if (category !== item.type) setCategory(item.type, false);
        currentId = id;
        if (view === 'details') renderDetails(item, section);
        else renderWorkflow(item);
        return true;
      },
      onLeave() {
        document.querySelector('.cv-family-member-dialog[open]')?.close();
      }
    });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
