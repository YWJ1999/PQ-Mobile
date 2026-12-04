(() => {
  const params = new URLSearchParams(location.search);
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

  const employees = {
    EBB01: {
      name: 'Aina Rahman',
      position: 'People Operations Executive',
      hireDate: '15 Jan 2026',
      employmentType: 'Permanent',
      confirmationDue: '15 Jul 2026'
    },
    EBB02: {
      name: 'Daniel Wong',
      position: 'Product Designer',
      hireDate: '03 Feb 2026',
      employmentType: 'Permanent',
      confirmationDue: '03 Aug 2026'
    },
    EBB03: {
      name: 'Nur Izzati',
      position: 'Finance Analyst',
      hireDate: '21 Mar 2026',
      employmentType: 'Contract',
      confirmationDue: '21 Sep 2026'
    }
  };

  function setBackTheme() {
    document.querySelectorAll('[data-option-back]').forEach(link => {
      const url = new URL(link.getAttribute('href'), location.href);
      url.searchParams.set('theme', theme);
      link.href = url.href;
    });
  }

  function showToast(message) {
    const toast = document.getElementById('employeeCareerToast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function renderAttachments(list, files) {
    const sharedStyle = list.classList.contains('form-attachment-list');
    list.replaceChildren();
    files.forEach((file, index) => {
      const row = document.createElement('div');
      row.className = sharedStyle ? 'form-attachment-item' : 'employee-career-attachment';

      const icon = document.createElement('i');
      icon.className = sharedStyle ? 'fa-solid fa-paperclip form-attachment-file-icon' : 'fa-solid fa-paperclip';
      icon.setAttribute('aria-hidden', 'true');

      const name = document.createElement('span');
      if (sharedStyle) name.className = 'form-attachment-file-name';
      const fileName = typeof file === 'string' ? file : file.name;
      name.textContent = fileName;
      name.title = fileName;

      const remove = document.createElement('button');
      remove.type = 'button';
      if (sharedStyle) remove.className = 'form-attachment-remove';
      remove.dataset.removeFile = String(index);
      remove.setAttribute('aria-label', `Remove ${fileName}`);
      remove.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

      row.append(icon, name, remove);
      list.append(row);
    });
  }

  function initAttachments(form, fileIds, listId) {
    const list = form.querySelector('#' + listId);
    if (!list) return;
    let files = [];

    form.querySelectorAll('[data-file-picker]').forEach(button => {
      button.addEventListener('click', () => form.querySelector('#' + button.dataset.filePicker)?.click());
    });

    fileIds.forEach(id => {
      form.querySelector('#' + id)?.addEventListener('change', event => {
        files = files.concat(Array.from(event.target.files || []));
        renderAttachments(list, files);
        event.target.value = '';
      });
    });

    list.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-file]');
      if (!button) return;
      files.splice(Number(button.dataset.removeFile), 1);
      renderAttachments(list, files);
    });
    return {
      load(attachments) {
        files = [...attachments];
        renderAttachments(list, files);
      },
      read() {
        return files.map(file => file instanceof File ? { name: file.name, size: file.size, type: file.type } : file);
      }
    };
  }

  function bindSubmit(form, message) {
    form?.addEventListener('submit', event => {
      event.preventDefault();
      showToast(message);
    });
  }

  function bindEmployee(selectId, fields, directory = employees) {
    const select = document.getElementById(selectId);
    if (!select) return;

    function update() {
      const employee = directory[select.value];
      Object.entries(fields).forEach(([fieldId, property]) => {
        const field = document.getElementById(fieldId);
        if (field) field.value = employee?.[property] || '';
      });
    }

    select.addEventListener('change', update);
    update();
  }

  function initFeedback() {
    const form = document.getElementById('feedbackForm');
    if (!form) return;
    const editId = params.get('edit');
    const record = editId ? window.EmployeeCareerFeedbackStore?.all().find(row => row.id === editId) : null;
    const fields = form.querySelector('employee-feedback-fields');
    if (!editId) { bindSubmit(form, 'Feedback submitted successfully'); return; }
    document.querySelector('h1').textContent = 'Edit Feedback';
    const submit = document.getElementById('feedbackSubmit');
    function syncHistoryLinks() {
      const activeTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      document.querySelectorAll('[data-option-back]').forEach(link => { link.href = `../history.html?category=feedback&theme=${activeTheme}`; });
    }
    syncHistoryLinks();
    new MutationObserver(syncHistoryLinks).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (!record) {
      submit.disabled = true;
      showToast('Feedback record not found');
      return;
    }
    fields.loadRecord(record);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      try {
        window.EmployeeCareerFeedbackStore.update(editId, fields.readChanges());
        window.location.href = document.querySelector('.form-cancel-btn').href;
      } catch {
        showToast('Unable to save feedback. Please try again.');
      }
    });
  }

  function initWhereabout() {
    const form = document.getElementById('whereaboutForm');
    if (!form) return;
    const project = document.getElementById('whereaboutProject');
    const task = document.getElementById('whereaboutTask');
    const tasks = {
      '': [],
      'project-nova': [['site-survey', 'Site Survey'], ['client-briefing', 'Client Briefing'], ['progress-review', 'Progress Review']],
      'peoplehub-rollout': [['staff-training', 'Staff Training'], ['data-review', 'Data Review'], ['launch-support', 'Launch Support']],
      'workplace-refresh': [['vendor-meeting', 'Vendor Meeting'], ['site-inspection', 'Site Inspection'], ['handover', 'Handover']]
    };

    function renderTasks() {
      task.innerHTML = '<option value="">Select Task</option>' + (tasks[project.value] || []).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
    }

    project.addEventListener('change', renderTasks);
    renderTasks();
    bindSubmit(form, 'Whereabout saved successfully');
  }

  function initCareerPlan() {
    const form = document.getElementById('careerPlanForm');
    if (!form) return;
    bindSubmit(form, 'Career plan updated successfully');
  }

  function initConfirmStaff() {
    const form = document.getElementById('confirmStaffForm');
    if (!form) return;
    bindEmployee('confirmEmployee', {
      confirmName: 'name',
      confirmPosition: 'position',
      confirmHireDate: 'hireDate',
      confirmEmploymentType: 'employmentType',
      confirmDue: 'confirmationDue'
    });
    initAttachments(form, ['confirmFiles', 'confirmCamera'], 'confirmAttachments');
    bindSubmit(form, 'Staff confirmation submitted successfully');
  }

  function initStaffExit() {
    const form = document.getElementById('staffExitForm');
    if (!form) return;
    bindEmployee('exitEmployee', {
      exitName: 'name',
      exitPosition: 'position'
    });
    initAttachments(form, ['exitFiles', 'exitCamera'], 'exitAttachments');
    bindSubmit(form, 'Staff exit submitted successfully');
  }

  function initStaffRequest() {
    const form = document.getElementById('staffRequestForm');
    if (!form) return;
    initAttachments(form, ['requestFiles', 'requestCamera'], 'requestAttachments');
    bindSubmit(form, 'Staff request submitted successfully');
  }

  function initKeyStaffNomination() {
    const form = document.getElementById('keyStaffNominationForm');
    if (!form) return;
    bindEmployee('nominationEmployee', { nominationName: 'name', nominationPosition: 'position' });
    initAttachments(form, ['nominationFiles', 'nominationCamera'], 'nominationAttachments');
    const select = document.getElementById('nominationEmployee');
    const id = document.getElementById('nominationEmployeeId');
    select.addEventListener('change', () => {
      id.textContent = employees[select.value] ? formatEmployeeNumber(select.value) : '';
      id.hidden = !id.textContent;
    });
  }

  function initStaffEngagement() {
    const form = document.getElementById('staffEngagementForm');
    if (!form) return;
    bindEmployee('engagementEmployee', { engagementName: 'name', engagementPosition: 'position' });
    const select = document.getElementById('engagementEmployee');
    const interviewee = document.getElementById('engagementInterviewee');
    const interviewees = {
      EBB47: { name: 'Mira Zainal', position: 'Training Coordinator' },
      EBB48: { name: 'Evan Teoh', position: 'Operations Analyst' },
      EBB49: { name: 'Anitha Siva', position: 'Accounts Executive' }
    };
    for (const [empNo, person] of Object.entries(interviewees)) {
      interviewee.add(new Option(`${person.name} (${formatEmployeeNumber(empNo)})`, empNo));
    }
    bindEmployee('engagementInterviewee', { engagementIntervieweePosition: 'position' }, interviewees);
    const id = document.getElementById('engagementEmployeeId');
    select.addEventListener('change', () => {
      id.textContent = employees[select.value] ? formatEmployeeNumber(select.value) : '';
      id.hidden = !id.textContent;
    });
    const today = new Date();
    document.getElementById('engagementInterviewDate').value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    initAttachments(form, ['engagementFiles', 'engagementCamera'], 'engagementAttachments');
    bindSubmit(form, 'Staff engagement ready for submission');
  }

  function init() {
    if (!document.body.classList.contains('employee-career-form-page')) return;
    setBackTheme();
    document.querySelectorAll('.employee-career-form-page select.employee-career-control').forEach(select => {
      if (select.parentElement.classList.contains('employee-career-form-select')) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'employee-career-form-select';
      select.before(wrapper);
      wrapper.append(select);
    });
    if (document.getElementById('feedbackForm')) customElements.whenDefined('employee-feedback-fields').then(initFeedback);
    initWhereabout();
    initCareerPlan();
    initConfirmStaff();
    initStaffExit();
    initStaffRequest();
    initKeyStaffNomination();
    initStaffEngagement();
  }

  window.EmployeeCareerForms = { showToast, initAttachments };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
