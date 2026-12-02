document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const store = window.WorkplacePendingStore;
  const selected = new Set();
  const actions = [['approve', 'Approve', 'fa-check'], ['resubmit', 'Resubmit', 'fa-rotate-left'], ['reject', 'Reject', 'fa-xmark']];
  const tabConfig = {
    'guest-visit': {
      kind: 'guest-visit',
      requestName: 'Guest Visit Request',
      detailsTitle: 'Guest Visit Request Approval',
      emptyText: 'Guest Visit requests awaiting review will appear here.'
    },
    inventory: {
      kind: 'inventory-request',
      requestName: 'Inventory Request',
      detailsTitle: 'Inventory Request Approval',
      emptyText: 'Inventory requests awaiting review will appear here.'
    }
  };
  const requestedTab = new URLSearchParams(window.location.search).get('tab');
  let activeTab = tabConfig[requestedTab] ? requestedTab : 'guest-visit';
  let visible = [];
  let filter;
  let currentId;
  let guestRevision;
  let sheet;
  let opener;
  let background = [];
  const date = value => value ? new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replace(' Sept ', ' Sep ') : '—';
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function icon(name) {
    const element = node('i', 'fa-solid ' + name);
    element.setAttribute('aria-hidden', 'true');
    return element;
  }
  function message(id, text) { $(id).textContent = text; $(id).hidden = !text; }
  function identity(name, empNo) {
    const copy = node('div', 'payroll-employee-copy');
    copy.append(node('strong', 'employee-name', employeeCardHeading.text(empNo, name)));
    return copy;
  }
  function detailActionButtons() {
    const grid = node('div', 'pending-action-grid');
    for (const [action, label, symbol] of actions) {
      const button = node('button', 'action-btn-' + action);
      button.type = 'button';
      button.dataset.approvalAction = action;
      button.append(icon(symbol), node('span', '', label));
      grid.append(button);
    }
    const close = node('button', 'action-btn-cancel', 'Cancel');
    close.type = 'button';
    close.dataset.approvalBack = '';
    grid.append(close);
    return grid;
  }
  function updateSelection() {
    $('workplacePendingSelectAll').checked = visible.length > 0 && visible.every(row => selected.has(row.id));
    $('workplacePendingSelectAll').indeterminate = selected.size > 0 && !$('workplacePendingSelectAll').checked;
    $('workplacePendingBulk').hidden = selected.size === 0;
    $('workplacePendingBulk').querySelector('bulk-approval-actions').syncWithQueue($('workplacePendingQueue'));
    $('workplacePendingSelectedCount').textContent = selected.size;
  }
  function updateTabs() {
    document.querySelectorAll('[data-workplace-tab]').forEach(tab => {
      const active = tab.dataset.workplaceTab === activeTab;
      if (active) document.querySelector('.admin-heading h1').textContent = tab.textContent.trim() + ' Approval';
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    $('workplacePendingQueue').setAttribute('aria-labelledby', 'workplacePendingTab-' + activeTab);
  }
  function setActiveTab(tab, focus = false) {
    if (!tabConfig[tab] || tab === activeTab) return;
    activeTab = tab;
    selected.clear();
    const url = new URL(window.location.href);
    if (tab === 'guest-visit') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState({}, '', url);
    render();
    if (focus) document.querySelector(`[data-workplace-tab="${tab}"]`).focus();
  }
  function renderCard(item) {
    const card = node('article', 'approval-request-card');
    card.dataset.approvalId = item.id;
    card.dataset.itemId = item.id;
    const header = node('header', 'payroll-approval-card-header');
    const checkbox = node('input', 'approval-card-checkbox');
    checkbox.type = 'checkbox';
    checkbox.checked = selected.has(item.id);
    checkbox.setAttribute('aria-label', `Select ${item.reference} for ${item.employeeName}`);
    checkbox.addEventListener('change', () => { if (checkbox.checked) selected.add(item.id); else selected.delete(item.id); updateSelection(); });
    const menu = node('button', 'three-dots-btn');
    menu.type = 'button';
    menu.setAttribute('aria-label', 'Options for ' + item.reference);
    menu.setAttribute('aria-haspopup', 'dialog');
    menu.append(icon('fa-ellipsis-vertical'));
    menu.addEventListener('click', () => {
      currentId = item.id;
      openSheet('workplaceApprovalMenu', menu);
    });
    header.append(checkbox, identity(item.employeeName, item.empNo), menu);
    const body = node('div', 'approval-card-body payroll-approval-card-body');
    const review = PendingApprovalPage.link(item.id);
    review.classList.add('workplace-approval-review');
    review.setAttribute('aria-label', 'View details for ' + item.reference);
    const status = node('span', 'payroll-approval-status');
    status.append(icon('fa-hourglass-half'), node('span', '', recordReviewStatusLabel(item.status)));
    header.insertBefore(status, menu);
    const reference = node('p', 'workplace-approval-reference', 'Ref: ' + item.reference);
    const rows = item.kind === 'inventory-request'
      ? [
          ['Quantity', String(item.quantity)], ['Request Item', item.requestItem],
          ['Required By', date(item.requiredBy)], ['Reason', item.reason]
        ]
      : [
          ['Visit Date', date(item.visitDate)], ['Visit Time', `${item.startTime} – ${item.endTime}`],
          ['Total Guest', String(item.totalGuest)], ['Location', item.location]
        ];
    header.querySelector('.payroll-employee-copy').append(reference);
    review.append(createApprovalCardDetails([['Submit Date', date(item.submitDate)], ...rows]));
    body.append(review, createApprovalCardActions('approvalAction'));
    PendingApprovalBackup.showAssignment(body.lastElementChild, { scope: 'workplace', id: item.id });
    card.append(header, body);
    return card;
  }
  function render() {
    try {
      const config = tabConfig[activeTab];
      const pending = store.getPending().filter(item => item.kind === config.kind);
      visible = pending.filter(item => filter.matches({
        keyword: `${item.employeeName} ${item.empNo} ${item.reference} ${config.requestName} ${item.requestItem || ''} ${item.reason || ''}`,
        startDate: item.submitDate,
        endDate: item.submitDate,
        submittedAt: item.submitDate
      }));
      const ids = new Set(visible.map(row => row.id));
      [...selected].forEach(id => { if (!ids.has(id)) selected.delete(id); });
      $('workplacePendingQueue').replaceChildren(...visible.map(renderCard));
      $('workplacePendingCount').textContent = visible.length;
      $('workplacePendingEmpty').hidden = visible.length > 0;
      $('workplacePendingEmptyText').textContent = pending.length ? 'Try another filter.' : config.emptyText;
      $('workplacePendingSelectAll').disabled = visible.length === 0;
      message('workplacePendingError', '');
    } catch {
      visible = [];
      selected.clear();
      $('workplacePendingQueue').replaceChildren();
      $('workplacePendingCount').textContent = '—';
      $('workplacePendingEmpty').hidden = true;
      $('workplacePendingSelectAll').disabled = true;
      message('workplacePendingError', 'Unable to load pending approvals. Please try again.');
    }
    updateTabs();
    updateSelection();
  }
  function closeSheet(restore = true) {
    if (!sheet) return;
    sheet.hidden = true;
    sheet.classList.remove('active');
    background.forEach(({ element, inert }) => { element.inert = inert; });
    background = [];
    sheet = null;
    if (restore) (opener?.isConnected ? opener : $('workplacePendingFilterTrigger')).focus({ preventScroll: true });
  }
  function openSheet(id, trigger) {
    closeSheet(false);
    sheet = $(id);
    opener = trigger || opener || document.activeElement;
    background = [...sheet.parentElement.children].filter(element => element !== sheet).map(element => ({ element, inert: element.inert }));
    background.forEach(({ element }) => { element.inert = true; });
    sheet.hidden = false;
    sheet.classList.add('active');
    sheet.querySelector('button').focus({ preventScroll: true });
  }
  function inventoryField(label, value) {
    const field = node('div', 'claim-field');
    field.append(
      node('span', 'claim-field-label', label),
      node('div', 'claim-control workplace-inventory-value', value === '' || value == null ? '—' : value)
    );
    return field;
  }
  function inventoryTextArea(label, value) {
    const field = node('label', 'claim-field');
    const textarea = node('textarea', 'claim-control workplace-inventory-value');
    textarea.readOnly = true;
    textarea.rows = 3;
    textarea.value = value || '—';
    field.append(node('span', 'claim-field-label', label), textarea);
    return field;
  }
  function inventorySection(title, ...fields) {
    const section = node('section', 'inventory-request-section');
    const stack = node('div', 'claim-form-stack');
    stack.append(...fields);
    section.append(node('h2', 'form-section-heading', title), stack);
    return section;
  }
  function renderInventoryDetails(target, item) {
    const card = node('div', 'claim-form-card');
    const documentInfo = inventorySection('Document Information',
      inventoryField('Document Reference', item.reference),
      inventoryField('Document Status', recordReviewStatusLabel(item.status)),
      inventoryField('Submit Date', recordSubmitDate.format(item.submitDate || item.requestDate, true))
    );
    const employee = inventorySection('Employee Detail',
      inventoryField('Employee#', formatEmployeeNumber(item.empNo)),
      inventoryField('Name', item.employeeName),
      inventoryField('Position', item.position),
      inventoryField('Department', item.department)
    );

    const attachments = node('div', 'inventory-upload-fieldset');
    const names = item.attachments.map(file => typeof file === 'string' ? file : file?.name).filter(Boolean);
    attachments.append(
      node('h3', 'form-section-heading workplace-inventory-attachment-title', 'Attachments'),
      node('div', 'claim-control workplace-inventory-value', names.join('\n') || 'No attachments')
    );
    const request = inventorySection('Request Details',
      inventoryField('Request Item', item.requestItem),
      inventoryField('Quantity', item.quantity),
      inventoryField('Required By', date(item.requiredBy)),
      inventoryField('Reason', item.reason),
      inventoryTextArea('Remarks', item.remarks),
      attachments
    );
    const survey = node('label', 'visit-choice');
    const surveySwitch = node('span', 'visit-switch');
    const input = node('input');
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.checked = Boolean(item.survey);
    input.disabled = true;
    const track = node('span', 'visit-switch-track');
    track.setAttribute('aria-hidden', 'true');
    surveySwitch.append(input, track);
    survey.append(node('span', '', 'Survey'), surveySwitch);
    const additional = inventorySection('Additional Details',
      inventoryField('Item Group', item.itemGroup),
      inventoryField('Item Type', item.itemType),
      survey,
      inventoryTextArea('Checklist', item.checklist),
      inventoryField('Unit of Measure', item.unitOfMeasure)
    );
    card.append(documentInfo, employee, request, additional);
    target.replaceChildren(card);
  }
  function renderDetails(item) {
    guestRevision = item.guestRevision;
    const config = item.kind === 'inventory-request' ? tabConfig.inventory : tabConfig['guest-visit'];
    $('workplaceApprovalDetailsTitle').textContent = config.detailsTitle;
    const general = $('approvalPanel-general');
    const visit = $('workplaceGuestVisit');
    const inventory = item.kind === 'inventory-request';
    general.hidden = !inventory;
    visit.hidden = inventory;
    visit.replaceChildren();
    if (inventory) {
      renderInventoryDetails(general, item);
    } else {
      const fields = document.createElement('guest-visit-fields');
      visit.append(fields);
      fields.showSubmission(item, date);
    }
    const commentLabel = node('label', 'workplace-approval-comment-label', 'Approver Action Comments');
    commentLabel.htmlFor = 'approvalComments';
    const comments = node('textarea', 'payroll-approval-comments claim-control');
    comments.rows = 3;
    comments.id = 'approvalComments';
    comments.maxLength = 2000;
    comments.value = item.approverComments;
    $('workplaceApprovalComments').replaceChildren(commentLabel, comments);
    $('workplaceApprovalDetailActions').replaceChildren(...detailActionButtons().children);
    message('workplaceApprovalDetailFeedback', '');
    general.parentElement.scrollTop = 0;
  }
  function renderWorkflow(item) {
    window.PQWorkflow.render($('workplaceApprovalWorkflowBody'), store.workflowModel(item));
  }
  function act(button) {
    const action = button.dataset.approvalAction;
    const inDetails = Boolean(button.closest('#workplaceApprovalDetails'));
    const card = button.closest('[data-item-id]');
    const ids = inDetails ? [currentId] : card ? [card.dataset.itemId] : [...selected];
    if (!ids.length) return;
    if (action === 'approve' && !inDetails && ids.length === 1) { PendingApprovalPage.open('details', ids[0], button); return; }
    const options = {};
    if (inDetails) {
      options.comments = $('approvalComments').value;
      options.guestRevision = guestRevision;
    }
    try {
      const count = store.act(ids, action, options);
      PendingApprovalPage.back();
      closeSheet(false);
      selected.clear();
      render();
      message('workplacePendingFeedback', `${count} request${count === 1 ? '' : 's'} ${ { approve: 'approved', resubmit: 'sent for resubmission', reject: 'rejected' }[action] }.`);
      $('workplacePendingFilterTrigger').focus({ preventScroll: true });
    } catch (error) {
      const text = /^(Please|End Time|Total Guest|This request)/.test(error.message) ? error.message : 'Unable to update this request. Please try again.';
      const feedback = inDetails ? 'workplaceApprovalDetailFeedback' : 'workplacePendingFeedback';
      message(feedback, text);
      if (inDetails) $('workplaceApprovalDetailFeedback').scrollIntoView({ block: 'nearest' });
    }
  }
  filter = window.PendingApprovalFilter.create('workplacePendingFilter', { summaryId: 'workplacePendingFilterSummary', onApply: render });
  const tabs = [...document.querySelectorAll('[data-workplace-tab]')];
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setActiveTab(tab.dataset.workplaceTab));
    tab.addEventListener('keydown', event => {
      let nextIndex;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      else return;
      event.preventDefault();
      setActiveTab(tabs[nextIndex].dataset.workplaceTab, true);
    });
  });
  $('workplacePendingFilterTrigger').addEventListener('click', filter.open);
  $('workplacePendingSelectAll').addEventListener('change', event => { visible.forEach(row => { if (event.target.checked) selected.add(row.id); else selected.delete(row.id); }); render(); });
  $('workplacePendingViewDetails').addEventListener('click', () => PendingApprovalPage.open('details', currentId, opener));
  $('workplacePendingViewWorkflow').addEventListener('click', () => PendingApprovalPage.open('workflow', currentId, opener));
  $('workplaceApprovalReview').addEventListener('submit', event => event.preventDefault());
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-approval-action]');
    if (button) act(button);
    if (event.target.closest('[data-close-workplace-approval]')) closeSheet();
  });
  document.querySelectorAll('.payroll-approval-overlay').forEach(overlay => {
    overlay.addEventListener('click', event => { if (event.target === overlay) closeSheet(); });
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); closeSheet(); }
      if (event.key !== 'Tab') return;
      const controls = [...overlay.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter(control => !control.disabled && control.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  });
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', event => {
    if (event.key === 'peoplehcm:workplace:pending-approval:v1' || event.key === 'peoplehcm:workplace:history:v1' || event.key === null) { closeSheet(); render(); }
  });
  render();
  PendingApprovalPage.register({
    render(view, id) {
      const item = store.getPending().find(record => record.id === id);
      if (!item) return false;
      closeSheet(false);
      setActiveTab(item.kind === 'inventory-request' ? 'inventory' : 'guest-visit');
      currentId = id;
      if (view === 'details') renderDetails(item);
      else renderWorkflow(item);
      return true;
    }
  });
});
