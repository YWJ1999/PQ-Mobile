(() => {
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const data = window.EMPLOYEE_CAREER_HISTORY_DATA || {feedback: [], whereabout: []};
  const whereaboutDeletedKey = 'pq_employee_career_whereabout_deleted';
  function deletedWhereabouts() {
    try {
      const ids = JSON.parse(localStorage.getItem(whereaboutDeletedKey) || '[]');
      return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
    } catch { return new Set(); }
  }
  function readWhereabouts() {
    const deleted = deletedWhereabouts();
    return data.whereabout.filter(row => !deleted.has(row.id)).map(row => ({ ...row }));
  }
  function readCVRequests() {
    const reference = window.EMPLOYEE_CAREER_CV_HISTORY_DATA || [];
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('pq_change_request_history') || '[]');
    } catch { saved = []; }
    const rows = [...reference, ...(Array.isArray(saved) ? saved : [])].filter(row => row && typeof row.id === 'string' && typeof row.submittedAt === 'string' && Array.isArray(row.changes));
    return [...new Map(rows.map(row => [row.id, row])).values()];
  }
  const records = {feedback: window.EmployeeCareerFeedbackStore?.all() || data.feedback.map(row => ({...row})), whereabout: readWhereabouts(), 'career-plan': (data['career-plan'] || []).map(row => ({...row})), 'cv-change-request': readCVRequests()};
  const labels = {feedback: 'Feedback', whereabout: 'Whereabout', 'career-plan': 'Career Plan', 'cv-change-request': 'CV Change Request'};
  const cvStatusLabels = {draft: 'Draft', submitted: 'Pending', resubmit: 'Resubmit', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled'};
  const defaults = {
    feedback: {from: '', to: '', type: '', category: '', status: ''},
    whereabout: {year: '', month: ''},
    'career-plan': {from: '', to: '', status: ''},
    'cv-change-request': {from: '', to: '', status: ''}
  };
  const filters = Object.fromEntries(Object.entries(defaults).map(([category, values]) => [category, {...values}]));
  const initialKind = new URLSearchParams(location.search).get('category');
  let kind = [...document.querySelectorAll('[data-history-kind]')].some(button => button.dataset.historyKind === initialKind) ? initialKind : 'feedback';
  const isRequestKind = () => kind === 'career-plan' || kind === 'cv-change-request';
  let activeRecord = null;
  let modal = null;
  let opener = null;
  let inerted = [];
  let pendingDelete = null;
  const date = value => value ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric'}) : '\u2014';
  const months = Array.from({length:12}, (_, index) => new Date(2026,index,1).toLocaleDateString('en-GB',{month:'long'}));
  function statusPill(key, label, icon) {
    const statusKey = escape(key);
    return `<span class="status-pill record-status-badge ${statusKey}" data-status="${statusKey}"><i class="fa-solid ${icon}" aria-hidden="true"></i>${escape(label)}</span>`;
  }
  const feedback = window.EmployeeCareerFeedbackStore;
  const requestLegend = Object.fromEntries(Object.entries(cvStatusLabels).map(([key, label]) => [label, key]));
  const legends = {
    feedback: feedback.statusTones,
    whereabout: { Pass: 'approved' },
    'career-plan': requestLegend,
    'cv-change-request': { ...requestLegend, 'Pending Approval': 'submitted', 'Pending HR Approval': 'submitted' }
  };
  const feedbackFilterKey = row => feedback.statusLabel(row) === 'Pending' ? 'submitted' : 'responded';
  const whereaboutStatus = statusPill('approved', 'Pass', 'fa-check');
  const recordDate = row => {
    if (kind === 'career-plan') return row.submitDate || '';
    if (kind !== 'cv-change-request') return row.date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(row.submittedAt)) return row.submittedAt;
    const local = new Date(row.submittedAt);
    if (Number.isNaN(local.getTime())) return '';
    return [local.getFullYear(), String(local.getMonth() + 1).padStart(2, '0'), String(local.getDate()).padStart(2, '0')].join('-');
  };
  const statusAliases = new Map([['submit', 'submitted'], ['approve', 'approved'], ['cancel', 'cancelled'], ['canceled', 'cancelled']]);
  const cvStatusKey = row => {
    const value = String(row.status || 'Submitted').trim().toLowerCase();
    return value.startsWith('pending ') ? 'pending' : (statusAliases.get(value) || value);
  };
  // The legacy submitted filter key includes requests awaiting approval.
  const cvStatusGroup = row => {
    const key = cvStatusKey(row);
    return key === 'pending' ? 'submitted' : key;
  };
  const cvStatus = row => {
    const key = cvStatusKey(row);
    const icons = {draft: 'fa-file-pen', pending: 'fa-paper-plane', submitted: 'fa-paper-plane', resubmit: 'fa-rotate-left', approved: 'fa-check', rejected: 'fa-xmark', cancelled: 'fa-ban'};
    const label = recordReviewStatusLabel(row.status || 'Pending');
    return statusPill(key, label, icons[key] || 'fa-file-lines');
  };
  const summaryRow = (label,value) => `<span class="history-card-row"><span>${escape(label)} :</span><strong>${escape(value || '\u2014')}</strong></span>`;
  const detailRow = (label,value,markup = false) => `<tr><th scope="row">${escape(label)}</th><td>${markup ? value : escape(value === '' || value == null ? '\u2014' : value)}</td></tr>`;
  const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

  function cvCardSummary(row) {
    const {total, affectedSections} = window.EmployeeCareerCVHistoryDetails.changeSummary(row);
    return summaryRow('Total Changes', String(total)) + summaryRow('Sections Affected', affectedSections.join(', ') || 'None');
  }

  function render() {
    document.querySelectorAll('[data-history-kind]').forEach(button => {
      const active = button.dataset.historyKind === kind;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    const label = labels[kind];
    $('historyCategoryTitle').textContent = label + ' History';
    setRecordLegend($('careerHistoryList').closest('main'), label + ' status', legends[kind]);
    const f = filters[kind];
    const rows = records[kind].filter(row => {
      if (isRequestKind()) return (!f.from || recordDate(row) >= f.from) && (!f.to || recordDate(row) <= f.to) && (!f.status || cvStatusGroup(row) === f.status);
      if (kind === 'whereabout') return (!f.year || row.date.slice(0,4) === f.year) && (!f.month || Number(row.date.slice(5,7)) === Number(f.month));
      return (!f.from || row.feedbackDate1 >= f.from) && (!f.to || row.feedbackDate1 <= f.to) &&
        (!f.type || row.type === f.type) && (!f.category || row.category === f.category) &&
        (!f.status || feedbackFilterKey(row) === f.status);
    });
    const summary = kind === 'feedback'
      ? [f.from ? 'From ' + date(f.from) : '', f.to ? 'To ' + date(f.to) : '', f.type, f.category, f.status ? $('historyStatus').querySelector(`option[value="${f.status}"]`).label : '']
      : kind === 'whereabout' ? [f.year || 'All Years', f.month ? months[Number(f.month)-1] : 'All Months']
      : [f.from ? 'From ' + date(f.from) : '', f.to ? 'To ' + date(f.to) : '', f.status ? cvStatusLabels[f.status] : ''];
    $('historyFilterSummary').textContent = summary.filter(Boolean).join(' / ') || (kind === 'career-plan' ? 'All Career Plans' : kind === 'cv-change-request' ? 'All CV Change Requests' : 'All Feedback');
    $('historyRecordCount').textContent = String(rows.length);
    $('historyEmptyState').hidden = rows.length > 0;
    $('careerHistoryList').innerHTML = rows.map(row => {
      const title = kind === 'cv-change-request' ? (row.reference || row.id)
        : kind === 'feedback' ? row.title : row.description;
      const details = kind === 'feedback'
        ? summaryRow('Feedback Date',date(row.feedbackDate1)) + summaryRow('Type',row.type) + summaryRow('Category',row.category)
        : kind === 'whereabout' ? summaryRow('Date',date(row.date)) + summaryRow('Time',`${row.startTime} - ${row.endTime}`) + summaryRow('Project',row.project) + summaryRow('Task',row.task)
        : kind === 'career-plan' ? summaryRow('Career Path',row.careerPath) + summaryRow('Next Position',row.nextPosition) + summaryRow('Target Date',date(row.targetDate))
        : kind === 'cv-change-request' ? cvCardSummary(row) : '';
      const reference = kind === 'cv-change-request' ? '' : row.reference;
      const heading = kind === 'career-plan'
        ? `<span class="history-card-title-row"><span class="cv-history-card-employee history-card-title"><span class="history-employee-name">${employeeCardHeading.html(row.empNo, row.name || row.employeeName)}</span></span></span>`
        : `<span class="history-card-title-row"><span class="history-card-title">${escape(title)}</span></span>`;
      const feedbackLabel = kind === 'feedback' ? feedback.statusLabel(row) : '';
      const badge = isRequestKind() ? cvStatus(row) : kind === 'whereabout' ? whereaboutStatus
        : statusPill(feedbackLabel.toLowerCase(), feedbackLabel, feedbackLabel === 'Pending' ? 'fa-paper-plane' : 'fa-reply');
      const submitDate = kind === 'cv-change-request' ? recordDate(row) : row.submitDate;
      const content = `
        <span class="history-card-header"><span class="history-card-heading">${heading}${reference ? `<span class="history-card-ref">Ref: ${escape(reference)}</span>` : ''}</span>${badge}</span>
        ${kind === 'whereabout' ? '' : recordSubmitDate.cardHTML(submitDate)}
        ${details ? `<span class="history-card-details ${kind === 'cv-change-request' ? 'cv-request-change-summary' : 'career-history-card-rows'}">${details}</span>` : ''}`;
      if (kind === 'feedback') {
        return `<article class="history-card-item career-history-feedback-card" data-status="${feedback.statusTones[feedbackLabel]}" data-record-id="${escape(row.id)}">
          <a class="career-history-card-open" aria-label="View ${escape(title)} feedback details" data-history-link href="${escape(HistoryRecordPage.href(kind, row.id))}">${content}</a>
        </article>`;
      }
      if (kind === 'whereabout') {
        return `<article class="history-card-item career-history-whereabout-card" data-status="approved" data-record-id="${escape(row.id)}">
          <a class="career-history-card-open" aria-label="View ${escape(title)} Whereabout details" data-history-link href="${escape(HistoryRecordPage.href(kind, row.id))}">${content}</a>
          <div class="career-history-card-actions"><button type="button" class="career-history-delete-btn" data-delete-whereabout="${escape(row.id)}" aria-label="Delete ${escape(title)} Whereabout" aria-haspopup="dialog" aria-controls="whereaboutDeleteOverlay">${recordCardActionLabels.delete}</button></div>
        </article>`;
      }
      return `<a class="history-card-item${kind === 'cv-change-request' ? ' cv-request-history-card' : ''}" data-status="${isRequestKind() ? escape(cvStatusGroup(row)) : 'approved'}" data-record-id="${escape(row.id)}" data-history-link href="${escape(HistoryRecordPage.href(kind, row.id))}">${content}
      </a>`;
    }).join('');
    $('careerHistoryList').querySelectorAll('[data-history-link]').forEach((link, index) => {
      const row = rows[index];
      const type = labels[kind];
      link.querySelector('.history-card-header').append(HistoryRecordPage.menuIcon());
      link.setAttribute('aria-label', 'Request options for ' + (row.reference || row.title || row.description || type));
      HistoryRecordPage.bindOptions(link, isRequestKind()
        ? { workflow: () => EmployeeCareerApprovalWorkflow.model(row, type) }
        : {});
    });
  }

  function showModal(target,focusTarget,returnFocus = document.activeElement) {
    opener = returnFocus;
    modal = target;
    target.classList.add('is-open');
    target.setAttribute('aria-hidden','false');
    inerted = Array.from(document.querySelector('.career-history-phone').children).filter(node => node !== target && !node.inert);
    inerted.forEach(node => {node.inert = true;});
    focusTarget.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden','true');
    modal = null;
    inerted.forEach(node => {node.inert = false;});
    inerted = [];
    if (opener?.isConnected) opener.focus();
    else (document.querySelector(`[data-history-kind="${kind}"]`) || $('historyFilterTrigger')).focus();
  }

  function requestDelete(row) {
    if (!row) return;
    closeModal();
    pendingDelete = { kind, id: row.id, fromDetails: HistoryRecordPage.active };
    $('whereaboutDeleteTitle').textContent = `Delete ${labels[kind]}?`;
    $('whereaboutDeleteMessage').textContent = kind === 'feedback'
      ? `Delete "${row.title}"?` : `Delete "${row.description}" on ${date(row.date)}?`;
    $('whereaboutDeleteError').hidden = true;
    showModal($('whereaboutDeleteOverlay'), $('whereaboutDeleteCancel'));
  }

  function cancelDelete() {
    pendingDelete = null;
    closeModal();
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const { kind: recordKind, id, fromDetails } = pendingDelete;
    try {
      if (recordKind === 'feedback') {
        feedback.remove(id);
        records.feedback = feedback.all();
        refreshFeedbackFilters();
      } else {
        const deleted = deletedWhereabouts();
        deleted.add(id);
        localStorage.setItem(whereaboutDeletedKey, JSON.stringify([...deleted]));
        records.whereabout = readWhereabouts();
      }
    } catch {
      $('whereaboutDeleteError').textContent = 'Unable to delete this record. Please try again.';
      $('whereaboutDeleteError').hidden = false;
      return;
    }
    pendingDelete = null;
    closeModal();
    activeRecord = null;
    render();
    if (fromDetails) HistoryRecordPage.back();
  }

  function selectOptions(id,label,values) {
    const select = $(id);
    if (!select) return;
    select.replaceChildren(new Option(label,''));
    [...new Set(values)].sort().forEach(value => select.add(new Option(value,value)));
  }

  function refreshFeedbackFilters() {
    for (const [id, label, key] of [['historyFeedbackType', 'All Types', 'type'], ['historyFeedbackCategory', 'All Categories', 'category']]) {
      selectOptions(id, label, records.feedback.map(row => row[key]).filter(Boolean));
      const selected = filters.feedback[key];
      if (![...$(id).options].some(option => option.value === selected)) filters.feedback[key] = '';
      $(id).value = filters.feedback[key];
    }
  }

  function fillFilter() {
    for (const [id, category] of [['feedbackHistoryFields', 'feedback'], ['whereaboutHistoryFields', 'whereabout'], ['cvHistoryFields', 'cv-change-request']]) {
      if ($(id)) $(id).hidden = category === 'cv-change-request' ? !isRequestKind() : kind !== category;
    }
    $('historyFilterTitle').textContent = 'Filter';
    $('historyFilterError').hidden = true;
    const f = filters[kind];
    if (kind === 'feedback') {
      $('historyDateFrom').value = f.from;
      $('historyDateTo').value = f.to;
      $('historyFeedbackType').value = f.type;
      $('historyFeedbackCategory').value = f.category;
      $('historyStatus').value = f.status;
    } else if (kind === 'whereabout') {
      selectOptions('historyYear','All Years',records.whereabout.map(row => row.date.slice(0,4)));
      $('historyYear').value = f.year;
      $('historyMonth').value = f.month;
    } else {
      $('cvHistoryDateFrom').value = f.from;
      $('cvHistoryDateTo').value = f.to;
      $('cvHistoryStatus').value = f.status;
    }
  }

  function formField(label, value, textareaId) {
    const field = document.createElement('div');
    field.className = 'employee-career-field';
    const caption = document.createElement(textareaId ? 'label' : 'span');
    caption.className = 'employee-career-label';
    caption.textContent = label;
    const control = document.createElement(textareaId ? 'textarea' : 'div');
    control.className = 'employee-career-control';
    if (textareaId) {
      control.id = textareaId;
      control.readOnly = true;
      control.rows = 3;
      caption.htmlFor = textareaId;
    }
    control.textContent = value == null || value === '' ? '—' : String(value);
    field.append(caption, control);
    return field;
  }

  function formGrid(...fields) {
    const grid = document.createElement('div');
    grid.className = 'employee-career-form-grid';
    grid.append(...fields);
    return grid;
  }

  function formCard(title) {
    const card = document.createElement('section');
    card.className = 'employee-career-form-card';
    const heading = document.createElement('div');
    heading.className = 'employee-career-form-heading';
    const accent = document.createElement('span');
    accent.setAttribute('aria-hidden', 'true');
    const caption = document.createElement('h2');
    caption.textContent = title;
    heading.append(accent, caption);
    card.append(heading);
    return card;
  }

  function feedbackTabs(card, review) {
    const layout = $('historyFeedbackTabs').content.cloneNode(true);
    const editor = layout.querySelector('#historyFeedbackEditor');
    editor.prepend(card);
    editor.append($('historyDetailActions'));
    layout.querySelector('#historyReviewPanel').append(review);
    const tabs = [...layout.querySelectorAll('[role="tab"]')];
    function selectTab(selected) {
      for (const tab of tabs) {
        const active = tab === selected;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        $(tab.getAttribute('aria-controls')).hidden = !active;
      }
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', event => {
        const other = tabs[1 - index];
        const next = { ArrowLeft: other, ArrowRight: other, Home: tabs[0], End: tabs[1] }[event.key];
        if (!next) return;
        event.preventDefault();
        selectTab(next);
        next.focus();
      });
    });
    return layout;
  }

  function renderRequestForm(row, isFeedback) {
    const view = document.createElement('div');
    view.className = 'employee-career-form-page career-history-request-form';

    const form = formCard(isFeedback ? 'Feedback Details' : 'Whereabout Details');
    const submitDate = recordSubmitDate.form(row.submitDate || row.submittedDate);
    submitDate.classList.add('employee-career-field');
    form.append(submitDate);
    const reference = row.referenceNo || row.reference || row.docRef;
    if (reference) form.append(formField('Reference No.', reference));

    if (isFeedback) {
      const fields = document.createElement('employee-feedback-fields');
      fields.loadRecord(row);
      form.append(formField('Status', feedback.statusLabel(row)), fields);
      const review = formCard('Review Information');
      review.append(
        formGrid(formField('Rating', row.rating), formField('Reward', row.reward)),
        formGrid(formField('Reviewed By', row.reviewedBy), formField('Reviewed Date', date(row.reviewedDate))),
        formField('Reviewer Comment', row.reviewerComment, 'historyReviewerComment')
      );
      view.append(feedbackTabs(form, review));
    } else {
      form.append(
        formField('Status', row.status || 'Pass'),
        formGrid(formField('Start Date', date(row.startDate || row.fromDate || row.date)), formField('End Date', date(row.endDate || row.toDate || row.date))),
        formGrid(formField('Start Time', row.startTime), formField('End Time', row.endTime)),
        formField('Location', row.location || row.description),
        formField('State', row.state),
        formGrid(formField('Project', row.project), formField('Task', row.task)),
        formField('Remarks', row.remarks, 'historyWhereaboutRemarks')
      );
      if (row.location && row.description && row.location !== row.description) form.append(formField('Description', row.description));
      view.append(form, $('historyDetailActions'));
    }
    return view;
  }

  function renderDetails(sectionKey) {
    const row = activeRecord;
    const body = $('historyDetailBody');
    body.toggleAttribute('data-detail-form-layout', kind === 'cv-change-request');
    const actions = $('historyDetailActions');
    if (isRequestKind() && body.contains(actions)) body.after(actions);
    actions.hidden = isRequestKind();
    $('historyEditFeedback').hidden = kind !== 'feedback';
    $('historyDeleteFeedback').hidden = kind !== 'feedback';
    $('historyDeleteWhereabout').hidden = kind !== 'whereabout';
    $('historyDetailsModal').classList.toggle('cv-history-mobile-sheet', kind === 'cv-change-request');
    $('historyDetailsModal').classList.toggle('change-request-page', kind === 'cv-change-request');
    $('historyDetailsModal').classList.toggle('career-plan-history-details', kind === 'career-plan');
    $('closeHistoryDetails').setAttribute('aria-label', sectionKey ? 'Back to CV Change Request Details' : 'Back to history');
    if (sectionKey) {
      $('historyDetailsModal').dataset.historyParent = HistoryRecordPage.href('cv-change-request', row.id);
      $('historyDetailTitle').textContent = window.EmployeeCareerCVHistoryDetails.sectionTitle(sectionKey);
      body.innerHTML = window.EmployeeCareerCVHistoryDetails.renderSection(row, sectionKey);
      return;
    }
    delete $('historyDetailsModal').dataset.historyParent;
    $('historyDetailTitle').textContent = kind === 'feedback' ? 'Feedback Detail' : kind === 'whereabout' ? 'Whereabout History Details' : kind === 'career-plan' ? 'Career Plan Details' : 'CV Change Request Details';
    if (kind === 'cv-change-request') {
      body.innerHTML = window.EmployeeCareerCVHistoryDetails.render(row, recordDetailStatus.html(row.documentStatus || row.status || 'Submitted'), date(recordDate(row)));
      return;
    }
    if (kind === 'feedback' || kind === 'whereabout') {
      body.replaceChildren(renderRequestForm(row, kind === 'feedback'));
      return;
    }
    const fields = [['Name',row.name],['Status',row.status || 'Submitted'],['Emp No.',row.empNo],['Position',row.position],['Department',row.department],['Career Path',row.careerPath],['Next Position',row.nextPosition],['Target Date',date(row.targetDate)],['Justification',row.justification],['Action Plan',row.actionPlan],['Development Needs',row.developmentNeeds],['Remarks',row.remarks],['Attachments',row.attachments?.length ? row.attachments.map(file=>file.name).join(', ') : 'No Data of Attachments']];
    $('historyDetailBody').innerHTML = `<table class="history-detail-table"><tbody>${recordSubmitDate.html(row.submitDate, 'tr')}${fields.map(([key,value]) => {
      if (key === 'Emp No.') return detailRow(key,`<span class="career-history-employee-id">${escape(formatEmployeeNumber(value))}</span>`,true);
      return detailRow(key,key === 'Status' ? recordDetailStatus.html(value) : value,key === 'Status');
    }).join('')}</tbody></table>`;
  }

  function init() {
    $('careerHistoryBack').href = `../index.html?scope=individual&theme=${theme()}`;
    new MutationObserver(() => {$('careerHistoryBack').href = `../index.html?scope=individual&theme=${theme()}`;}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    refreshFeedbackFilters();
    selectOptions('historyYear','All Years',records.whereabout.map(row=>row.date.slice(0,4)));
    months.forEach((month,index)=>$('historyMonth')?.add(new Option(month,String(index+1))));
    document.querySelectorAll('[data-history-kind]').forEach(button=>button.addEventListener('click',() => {
      kind = button.dataset.historyKind;
      const url = new URL(location.href);
      url.searchParams.set('category',kind);
      history.replaceState(null,'',url);
      render();
    }));
    $('careerHistoryList').addEventListener('click',event => {
      const deleteButton = event.target.closest('[data-delete-whereabout]');
      if (deleteButton && kind === 'whereabout') {
        requestDelete(records.whereabout.find(row => row.id === deleteButton.dataset.deleteWhereabout));
      }
    });
    $('historyFilterTrigger').addEventListener('click',() => {fillFilter(); showModal($('historyFilterModal'),$('closeHistoryFilter'));});
    $('historyDeleteFeedback').addEventListener('click', () => { if (kind === 'feedback') requestDelete(activeRecord); });
    $('historyDeleteWhereabout').addEventListener('click', () => { if (kind === 'whereabout') requestDelete(activeRecord); });
    $('whereaboutDeleteConfirm').addEventListener('click', confirmDelete);
    [$('whereaboutDeleteCancel'), $('whereaboutDeleteClose')].forEach(button => button.addEventListener('click', cancelDelete));
    $('whereaboutDeleteOverlay').addEventListener('click', event => { if (event.target === $('whereaboutDeleteOverlay')) cancelDelete(); });
    $('historyDetailBody').addEventListener('submit', event => {
      const editor = event.target;
      if (editor.id !== 'historyFeedbackEditor') return;
      event.preventDefault();
      try {
        feedback.update(activeRecord.id, editor.querySelector('employee-feedback-fields').readChanges());
      } catch {
        editor.querySelector('[role="alert"]').hidden = false;
        return;
      }
      records.feedback = feedback.all();
      refreshFeedbackFilters();
      render();
      HistoryRecordPage.back();
    });
    $('historyDetailBody').addEventListener('click', event => {
      const familyMember = event.target.closest('[data-cv-family-member]');
      if (familyMember) {
        const id = [activeRecord.id, familyMember.dataset.cvFamilyMember, familyMember.dataset.cvFamilyIndex].join('/');
        HistoryRecordPage.open('cv-family', id, familyMember.querySelector('button'));
        return;
      }
      const qualificationCard = event.target.closest('[data-qualification-card-toggle]');
      if (qualificationCard) {
        window.EmployeeCareerCVHistoryDetails.toggleQualificationCard($('historyDetailBody'), qualificationCard.dataset.qualificationCardToggle);
        return;
      }
      const qualificationTab = event.target.closest('[data-qualification-tab]');
      if (qualificationTab) {
        window.EmployeeCareerCVHistoryDetails.selectQualificationTab($('historyDetailBody'), qualificationTab.dataset.qualificationTab, true);
        return;
      }
      const tab = event.target.closest('[data-cv-tab]');
      if (tab) window.EmployeeCareerCVHistoryDetails.selectTab($('historyDetailBody'), tab.dataset.cvTab);
    });
    $('historyDetailBody').addEventListener('keydown', event => {
      if (event.target.closest('[data-qualification-tab]')) window.EmployeeCareerCVHistoryDetails.qualificationKeydown(event, $('historyDetailBody'));
      else window.EmployeeCareerCVHistoryDetails.keydown(event, $('historyDetailBody'));
    });
    $('resetHistoryFilter').addEventListener('click',() => {filters[kind] = {...defaults[kind]}; fillFilter(); render();});
    $('historyFilterForm').addEventListener('submit',event => {
      event.preventDefault();
      if (kind === 'feedback') {
        const from = $('historyDateFrom').value, to = $('historyDateTo').value;
        if (from && to && from > to) {
          $('historyFilterError').hidden = false;
          $('historyFilterError').textContent = 'End Date must be on or after Start Date.';
          $('historyDateTo').focus();
          return;
        }
        filters.feedback = {from,to,type:$('historyFeedbackType').value,category:$('historyFeedbackCategory').value,status:$('historyStatus').value};
      } else if (kind === 'whereabout') filters.whereabout = {year:$('historyYear').value,month:$('historyMonth').value};
      else {
        const from = $('cvHistoryDateFrom').value, to = $('cvHistoryDateTo').value;
        if (from && to && from > to) {
          $('historyFilterError').hidden = false;
          $('historyFilterError').textContent = 'End Date must be on or after Start Date.';
          $('cvHistoryDateTo').focus();
          return;
        }
        filters[kind] = {from, to, status: $('cvHistoryStatus').value};
      }
      render();
      closeModal();
    });
    $('closeHistoryFilter').addEventListener('click',closeModal);
    $('historyFilterModal').addEventListener('click', event => { if (event.target === event.currentTarget) closeModal(); });
    document.addEventListener('keydown',event => {
      if (!modal) return;
      if (event.key === 'Escape') {event.preventDefault(); if (modal === $('whereaboutDeleteOverlay')) cancelDelete(); else closeModal();}
      if (event.key !== 'Tab' || !modal) return;
      const focusable = Array.from(modal.querySelectorAll('button, input, select, textarea, a[href]')).filter(node=>!node.disabled && node.tabIndex >= 0 && node.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {event.preventDefault(); last.focus();}
      else if (!event.shiftKey && document.activeElement === last) {event.preventDefault(); first.focus();}
    });
    render();
    HistoryRecordPage.register((category, id) => {
      if (category === 'cv-family') {
        const memberKey = /^(.+)\/(existing|deleted)\/(\d+)$/.exec(id);
        const request = memberKey && records['cv-change-request'].find(row => row.id === memberKey[1]);
        const member = request && window.EmployeeCareerCVHistoryDetails.familyMembers(request)[memberKey[2]][Number(memberKey[3])];
        if (!member) return;
        const rows = $('historyFamilyRows');
        rows.replaceChildren();
        window.EmployeeCareerCVFamilyDetails.renderRows(member, rows);
        $('historyFamilyDetails').dataset.historyParent = HistoryRecordPage.href('cv-section', request.id + '/family');
        return $('historyFamilyDetails');
      }
      let sectionKey;
      if (category === 'cv-section') {
        const split = id.lastIndexOf('/');
        sectionKey = id.slice(split + 1);
        if (split < 1 || !window.EmployeeCareerCVHistoryDetails.sectionTitle(sectionKey)) return;
        category = 'cv-change-request';
        id = id.slice(0, split);
      }
      const record = Object.hasOwn(records, category) && records[category].find(row => row.id === id);
      if (!record) return;
      if (kind !== category) { kind = category; render(); }
      activeRecord = record;
      renderDetails(sectionKey);
      return $('historyDetailsModal');
    }, () => {
      activeRecord = null;
    });
  }
  document.addEventListener('DOMContentLoaded',init);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (window.EmployeeCareerFeedbackStore) records.feedback = window.EmployeeCareerFeedbackStore.all();
    records.whereabout = readWhereabouts();
    refreshFeedbackFilters();
    render();

  });
})();
