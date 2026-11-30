(() => {
  const source = window.TRAINING_CALENDAR_DATA || { initialMonth: '2026-10', events: [] };
  const pageType = document.body.dataset.trainingCalendarPage;
  const params = new URLSearchParams(location.search);
  const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

  function parseDateKey(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function formatDate(value) {
    const date = parseDateKey(value);
    return date ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date) : value;
  }

  function formatTime(value) {
    const match = /T(\d{2}):(\d{2})/.exec(value || '');
    if (!match) return '-';
    const hour = Number(match[1]);
    return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
  }

  function formatDateTime(value) {
    const [key] = (value || '').split('T');
    return `${formatDate(key)}, ${formatTime(value)}`;
  }

  function dashboardUrl(date) {
    return `../index.html?scope=individual&date=${encodeURIComponent(date)}&theme=${theme()}`;
  }

  function detailsUrl(event) {
    const query = new URLSearchParams({ request: event.id, date: event.date, theme: theme() });
    const base = pageType === 'home' ? 'modules/training-competency/' : '';
    return `${base}options/training-request-details.html?${query}`;
  }

  function initCalendarAndSchedule() {
    const section = document.getElementById('trainingCalendarSection');
    const grid = document.getElementById('trainingCalendarGrid');
    const monthTitle = document.getElementById('trainingCalendarMonth');
    const eventOverlay = document.getElementById('trainingCalendarSheet');
    const eventList = document.getElementById('trainingCalendarEvents');
    const eventDate = document.getElementById('trainingCalendarSheetDate');
    const eventClose = document.getElementById('trainingCalendarSheetClose');
    const classDetailsOverlay = document.getElementById('trainingClassDetailsModal');
    const classDetailsFields = document.getElementById('trainingClassDetailsFields');
    const classDetailsClose = document.getElementById('trainingClassDetailsClose');
    const main = document.querySelector('main, .dashboard-home > .main-content');
    const calendarFragment = !!section && location.hash === '#trainingCalendarSection';
    if (calendarFragment) {
      // Older return links must not trigger a browser jump through the phone frame.
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(null, '', url);
    }
    const initialParts = (source.initialMonth || '2026-10').split('-').map(Number);
    const requestedDate = parseDateKey(params.get('date'));
    let visibleMonth = requestedDate || new Date(initialParts[0], initialParts[1] - 1, 1);
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    let selectedDate = requestedDate ? params.get('date') : '';
    let lastEventTrigger = null;
    let lastClassDetailsTrigger = null;
    let backgroundState = [];

    function scrollToCalendar(behavior = 'auto') {
      const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      main.scrollTo({
        top: main.scrollTop + section.getBoundingClientRect().top - main.getBoundingClientRect().top - margin,
        behavior
      });
    }

    section?.addEventListener('training:showcalendar', () => {
      scrollToCalendar('smooth');
      monthTitle.focus({ preventScroll: true });
    });

    function eventsFor(key) {
      return source.events.filter(event => event.date === key);
    }

    function createDay(date) {
      const key = dateKey(date);
      const events = eventsFor(key);
      const day = document.createElement(events.length ? 'button' : 'span');
      day.className = 'cal-day-cell';
      day.dataset.date = key;
      day.dataset.hasEvents = String(Boolean(events.length));
      if (key === selectedDate) day.classList.add('selected');
      const number = document.createElement('span');
      number.className = 'cal-date-num';
      number.textContent = date.getDate();
      day.append(number);
      if (events.length) {
        day.type = 'button';
        day.classList.add('status-event');
        day.setAttribute('aria-label', `${formatDate(key)}, ${events.length} training ${events.length === 1 ? 'activity' : 'activities'}`);
        const tag = document.createElement('span');
        tag.className = 'cal-cell-tag';
        tag.textContent = 'TRAIN';
        day.append(tag);
        day.addEventListener('click', () => openEventSheet(key, day));
      }
      return day;
    }

    function render() {
      if (!grid) return;
      const year = visibleMonth.getFullYear();
      const month = visibleMonth.getMonth();
      monthTitle.textContent = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(visibleMonth);
      const fragment = document.createDocumentFragment();
      const leadCount = (new Date(year, month, 1).getDay() + 6) % 7;
      const previousMonthLastDate = new Date(year, month, 0).getDate();
      for (let index = leadCount; index > 0; index -= 1) {
        const placeholder = document.createElement('span');
        placeholder.className = 'cal-day-cell other-month';
        placeholder.textContent = previousMonthLastDate - index + 1;
        fragment.append(placeholder);
      }
      const dayCount = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= dayCount; day += 1) fragment.append(createDay(new Date(year, month, day)));
      grid.replaceChildren(fragment);
    }

    function classDetailRow(label, value, modifier = '') {
      const row = document.createElement('div');
      row.className = 'training-calendar-class-detail-row';
      const term = document.createElement('dt');
      term.textContent = label;
      const description = document.createElement('dd');
      description.append(label === 'Class Status' ? recordDetailStatus.create(value) : value || '-');
      if (modifier) description.classList.add(modifier);
      row.append(term, description);
      return row;
    }

    function closeClassDetails(restoreFocus = true) {
      if (classDetailsOverlay.getAttribute('aria-hidden') === 'true') return;
      classDetailsOverlay.classList.remove('is-open');
      classDetailsOverlay.setAttribute('aria-hidden', 'true');
      eventOverlay.inert = false;
      if (restoreFocus && lastClassDetailsTrigger?.isConnected) lastClassDetailsTrigger.focus({ preventScroll: true });
    }

    function openClassDetails(event, trigger) {
      const details = event.classDetails;
      lastClassDetailsTrigger = trigger;
      classDetailsFields.replaceChildren(
        classDetailRow('Class', details.class),
        classDetailRow('Class Status', details.classStatus),
        classDetailRow('Description', details.description),
        classDetailRow('Course Title', details.courseTitle),
        classDetailRow('Start', formatDateTime(details.start)),
        classDetailRow('End', formatDateTime(details.end)),
        classDetailRow('Venue', details.venue),
        classDetailRow('Closing Date', formatDateTime(details.closingDate)),
        classDetailRow('Trainer / Facilitator', details.trainer),
        classDetailRow('Class / Capacity', details.capacity),
        classDetailRow('Remark', details.remark),
        classDetailRow('Class Attachment', details.attachment, 'training-calendar-class-attachment')
      );
      eventOverlay.inert = true;
      classDetailsOverlay.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => {
        if (classDetailsOverlay.getAttribute('aria-hidden') === 'true') return;
        classDetailsOverlay.classList.add('is-open');
        requestAnimationFrame(() => {
          if (classDetailsOverlay.getAttribute('aria-hidden') === 'false') classDetailsClose.focus({ preventScroll: true });
        });
      });
    }

    function closeEventSheet(restoreFocus = true) {
      if (eventOverlay.getAttribute('aria-hidden') === 'true') return;
      closeClassDetails(false);
      eventOverlay.classList.remove('is-open');
      eventOverlay.setAttribute('aria-hidden', 'true');
      backgroundState.forEach(({ element, inert }) => { element.inert = inert; });
      backgroundState = [];
      if (restoreFocus && lastEventTrigger?.isConnected) lastEventTrigger.focus({ preventScroll: true });
    }

    function openEventSheet(key, trigger) {
      if (eventOverlay.getAttribute('aria-hidden') === 'false') return;
      const events = eventsFor(key);
      if (!events.length) return;
      selectedDate = key;
      render();
      lastEventTrigger = grid?.querySelector(`[data-date="${key}"]`) || trigger;
      eventDate.textContent = formatDate(key);
      eventList.replaceChildren(...events.map(event => {
        const details = event.classDetails;
        const status = event.requestDetails?.documentStatus || event.status || 'Pending';
        const statusTheme = status.toLowerCase();
        const card = document.createElement('article');
        card.className = 'training-calendar-event-card history-card-item';
        card.dataset.status = statusTheme;
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View details for class ${details.class}`);
        const heading = document.createElement('div');
        heading.className = 'history-card-heading';
        const title = document.createElement('h3');
        title.className = 'history-card-title';
        title.textContent = details.class;
        const course = document.createElement('div');
        course.className = 'history-card-ref';
        course.textContent = `Course: ${details.courseTitle}`;
        heading.append(title, course);
        const badge = document.createElement('span');
        badge.className = 'card-status-badge';
        badge.dataset.status = statusTheme;
        const statusIcon = document.createElement('i');
        statusIcon.className = statusTheme === 'approved' ? 'fa-solid fa-check' : 'fa-solid fa-hourglass-half';
        statusIcon.setAttribute('aria-hidden', 'true');
        badge.append(statusIcon, document.createTextNode(recordReviewStatusLabel(status)));
        const header = document.createElement('header');
        header.className = 'training-calendar-event-card-header history-card-header';
        header.append(heading, badge);
        const body = document.createElement('div');
        body.className = 'training-calendar-history-details history-card-details';
        const description = document.createElement('div');
        description.className = 'training-calendar-event-detail training-calendar-event-meta-row';
        description.dataset.field = 'description';
        const descriptionLabel = document.createElement('span');
        descriptionLabel.textContent = 'Description';
        const descriptionValue = document.createElement('strong');
        descriptionValue.textContent = details.description;
        description.append(descriptionLabel, descriptionValue);
        const time = document.createElement('div');
        time.className = 'training-calendar-event-time training-calendar-event-meta-row';
        const timeLabel = document.createElement('span');
        timeLabel.textContent = 'Time';
        const timeValue = document.createElement('strong');
        timeValue.textContent = `${formatTime(details.start)} – ${formatTime(details.end)}`;
        time.append(timeLabel, timeValue);
        const actions = document.createElement('footer');
        actions.className = 'training-calendar-event-actions history-card-actions';
        const detail = document.createElement('a');
        detail.className = 'training-calendar-detail';
        detail.href = detailsUrl(event);
        detail.textContent = 'Detail';
        detail.addEventListener('click', clickEvent => {
          clickEvent.stopPropagation();
          detail.href = detailsUrl(event);
        });
        card.addEventListener('click', () => openClassDetails(event, card));
        card.addEventListener('keydown', keyEvent => {
          if (keyEvent.target !== card) return;
          if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
            keyEvent.preventDefault();
            openClassDetails(event, card);
          }
        });
        actions.append(detail);
        body.append(description, time);
        card.append(header, body, actions);
        return card;
      }));
      backgroundState = [...eventOverlay.closest('.phone-container').children]
        .filter(element => !element.contains(eventOverlay) && !element.contains(classDetailsOverlay))
        .map(element => ({ element, inert: element.inert }));
      backgroundState.forEach(({ element }) => { element.inert = true; });
      eventOverlay.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => {
        if (eventOverlay.getAttribute('aria-hidden') === 'true') return;
        eventOverlay.classList.add('is-open');
        requestAnimationFrame(() => {
          if (eventOverlay.getAttribute('aria-hidden') === 'false') eventClose.focus({ preventScroll: true });
        });
      });
    }

    document.getElementById('trainingCalendarPrevious')?.addEventListener('click', () => {
      visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
      selectedDate = '';
      render();
    });
    document.getElementById('trainingCalendarNext')?.addEventListener('click', () => {
      visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
      selectedDate = '';
      render();
    });
    document.getElementById('trainingCalendarInfo')?.addEventListener('click', () => {
      if (typeof window.showToast === 'function') window.showToast('Purple dates indicate scheduled training activities.');
    });
    eventClose.addEventListener('click', () => closeEventSheet());
    eventOverlay.addEventListener('click', event => {
      if (event.target === eventOverlay) closeEventSheet();
    });
    classDetailsClose.addEventListener('click', () => closeClassDetails());
    document.getElementById('trainingClassDetailsCancel').addEventListener('click', () => closeClassDetails());
    classDetailsOverlay.addEventListener('click', event => {
      if (event.target === classDetailsOverlay) closeClassDetails();
    });
    document.addEventListener('keydown', event => {
      const classDetailsOpen = classDetailsOverlay.getAttribute('aria-hidden') === 'false';
      const activeOverlay = classDetailsOpen ? classDetailsOverlay
        : eventOverlay.getAttribute('aria-hidden') === 'false' ? eventOverlay : null;
      if (!activeOverlay) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (classDetailsOpen) closeClassDetails();
        else closeEventSheet();
      } else if (event.key === 'Tab') {
        const controls = [...activeOverlay.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')]
          .filter(element => !element.disabled && element.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus({ preventScroll: true });
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus({ preventScroll: true });
        }
      }
    });
    document.querySelector('[data-home-notifications]')?.addEventListener('click', event => {
      const trigger = event.target.closest('[data-reminder-type="training"]');
      if (trigger) openEventSheet(trigger.dataset.trainingDate, trigger);
    });
    render();
    if (section && (calendarFragment || selectedDate)) scrollToCalendar();
    if (grid && selectedDate && eventsFor(selectedDate).length) {
      const trigger = grid.querySelector(`[data-date="${selectedDate}"]`);
      requestAnimationFrame(() => openEventSheet(selectedDate, trigger));
    }
  }

  function field(label, value, name, renderer) {
    const row = document.createElement('div');
    row.className = 'training-request-field';
    if (name) row.dataset.field = name;
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    if (renderer) description.append(renderer());
    else description.textContent = value || '-';
    row.append(term, description);
    return row;
  }

  function initDetails() {
    const fromHistory = params.get('from') === 'history';
    const empNo = window.TRAINING_COMPETENCY_INDIVIDUAL?.employee?.empNo;
    const event = source.events.find(item => item.id === params.get('request')
      && (!fromHistory || (empNo && item.requestDetails?.employee?.empNo === empNo)));
    const details = document.getElementById('trainingRequestDetails');
    const unavailable = document.getElementById('trainingRequestUnavailable');
    const classFields = document.getElementById('trainingClassDetails');
    const requestFields = document.getElementById('trainingRequestFields');
    const selectedDate = event?.date || params.get('date') || source.events[0]?.date || `${source.initialMonth}-01`;
    function syncLinks() {
      const href = fromHistory ? TrainingHistory.href(params.get('status') || '', theme()) : dashboardUrl(selectedDate);
      document.getElementById('trainingRequestBack').href = href;
      document.getElementById('trainingRequestCancel').href = href;
    }
    if (fromHistory) {
      document.getElementById('trainingRequestBack').setAttribute('aria-label', 'Back to Training History');
      document.querySelector('#trainingRequestCancel span').textContent = 'Back to History';
    }
    syncLinks();
    new MutationObserver(syncLinks).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (!event) {
      details.hidden = true;
      unavailable.hidden = false;
      return;
    }
    const classData = event.classDetails;
    const requestData = event.requestDetails;
    classFields.replaceChildren(
      field('Class', classData.class),
      field('Class Status', '', 'class-status', () => recordDetailStatus.create(classData.classStatus)),
      field('Description', classData.description), field('Course Title', classData.courseTitle),
      field('Start', formatDateTime(classData.start)), field('End', formatDateTime(classData.end)), field('Venue', classData.venue),
      field('Trainer / Facilitator', classData.trainer), field('Class Capacity', classData.capacity), field('Remark', classData.remark)
    );
    requestFields.replaceChildren(
      field(fromHistory ? 'Reference No.' : 'Document Reference', requestData.documentReference, 'reference'),
      field('Document Status', '', 'document-status', () => recordDetailStatus.create(requestData.documentStatus)),
      field('Employee', '', 'employee', () => {
        const wrapper = document.createElement('span');
        const name = document.createElement('span');
        name.className = 'training-request-employee-name';
        name.textContent = requestData.employee.name;
        const employeeId = document.createElement('span');
        employeeId.className = 'training-request-employee-id';
        employeeId.textContent = formatEmployeeNumber(requestData.employee.empNo);
        wrapper.append(name, employeeId);
        return wrapper;
      }),
      field('Attendance Status', '', 'attendance-status', () => recordDetailStatus.create(requestData.attendanceStatus)),
      field('Reason', requestData.reason), field('Is Require Traveling', requestData.requireTraveling),
      field('Is Require Accommodation', requestData.requireAccommodation), field('Is Vegetarian', requestData.vegetarian),
      field('Remark', requestData.remark), field('Attended Hours', requestData.attendedHours),
      field('Attendance Remark', requestData.attendanceRemark), field('Approver Comments', requestData.approverComments)
    );
    if (fromHistory) {
      details.classList.add('training-history-request');
      const summary = document.createElement('header');
      summary.className = 'training-history-employee';
      const heading = document.createElement('h2');
      heading.textContent = employeeCardHeading.text(requestData.employee.empNo, requestData.employee.name);
      summary.append(heading, recordDetailStatus.create(requestData.documentStatus));
      details.prepend(summary, requestFields.closest('section'));
      requestFields.querySelector('[data-field="employee"]').remove();
      requestFields.querySelector('[data-field="document-status"]').remove();
      if (!requestData.documentReference) requestFields.querySelector('[data-field="reference"]').remove();
      const submitted = recordSubmitDate.format(requestData.submittedAt, true);
      if (submitted) requestFields.prepend(field('Submit Date', submitted));
    }
  }

  if (pageType === 'dashboard' || pageType === 'home') initCalendarAndSchedule();
  if (pageType === 'details') initDetails();
})();
