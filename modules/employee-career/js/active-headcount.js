(() => {
  const params = new URLSearchParams(location.search);
  const tile = params.get('workforce');
  const workforce = tile && window.AttendanceWorkforce.getReport(tile);
  const report = workforce || window.EMPLOYEE_CAREER_ACTIVE_HEADCOUNT || { statuses: [], employees: [] };
  const title = report.title || 'Active Headcount';
  let groupLabel = report.groupLabel || 'Status';
  let groups = report.statuses;
  const staffLabel = workforce ? 'staff' : 'active staff';
  const cardFields = workforce ? {
    scheduled: [['Shift', 'shiftName'], ['Scheduled In / Out Time', 'scheduledTimes']],
    ot: [['OT Type', 'otType'], ['Start Time / End Time', 'otTimes']],
    present: [['Clock Times', 'clockTimes'], ['Present Hours', 'presentHours']],
    noshow: [['Shift', 'shift'], ['Late Hours', 'lateHours']]
  }[tile] : [['Grade', 'grade'], ['Position', 'position']];
  const $ = id => document.getElementById(id);
  const state = {
    view: 'chart',
    selectedStatus: null,
    statusTrigger: null,
    employeeTrigger: null,
    inertedElements: []
  };
  let total = report.employees.length;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }


  function formatDate(value) {
    return new Date(value + 'T12:00:00').toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function renderChart() {
    const circumference = 2 * Math.PI * 70;
    let offset = 0;
    $('activeHeadcountChartTotal').textContent = String(total);
    $('activeHeadcountAsAt').textContent = 'As At ' + formatDate(report.asAt);
    $('activeHeadcountChartSegments').replaceChildren();
    $('activeHeadcountChartLegend').replaceChildren();

    groups.forEach(status => {
      const length = total ? status.count / total * circumference : 0;
      const segment = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      Object.entries({
        cx: 90,
        cy: 90,
        r: 70,
        fill: 'none',
        stroke: status.color,
        'stroke-width': 22,
        'stroke-dasharray': `${length} ${circumference - length}`,
        'stroke-dashoffset': -offset
      }).forEach(([key, value]) => segment.setAttribute(key, value));
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${status.label}: ${status.count} (${(status.count / total * 100).toFixed(2)}%)`;
      segment.append(title);
      $('activeHeadcountChartSegments').append(segment);
      offset += length;

      const row = node('div', 'staff-list-legend-row active-headcount-legend-grid');
      row.dataset.headcountChartStatus = status.id;
      const name = node('div', 'staff-list-legend-name');
      const swatch = node('i');
      swatch.style.background = status.color;
      swatch.setAttribute('aria-hidden', 'true');
      name.append(swatch, node('span', 'active-headcount-status-label', status.label));
      row.append(
        name,
        node('strong', 'active-headcount-status-count', String(status.count)),
        node('span', '', (status.count / total * 100).toFixed(2) + '%')
      );
      $('activeHeadcountChartLegend').append(row);
    });
  }

  function renderSummary() {
    $('activeHeadcountSummaryTotalRecords').textContent = String(groups.length);
    const list = $('activeHeadcountSummaryList');
    list.replaceChildren();
    groups.forEach(status => {
      const row = node('tr', 'active-headcount-summary-row');
      row.tabIndex = 0;
      row.dataset.headcountStatusSummary = status.id;
      row.setAttribute('aria-label', `View ${status.count} ${status.label} ${staffLabel} records`);
      const label = node('th', 'active-headcount-status-label', status.label);
      label.scope = 'row';
      row.append(label, node('td', 'active-headcount-status-count', String(status.count)));
      row.addEventListener('click', () => showStaff(status, row));
      row.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showStaff(status, row);
        }
      });
      list.append(row);
    });
  }

  function renderStaff(status) {
    const employees = status.records;
    const shiftDate = tile === 'present' ? formatDate(report.asAt) : null;
    $('activeHeadcountStaffTotalRecords').textContent = String(employees.length);
    const list = $('activeHeadcountStaffList');
    list.replaceChildren();

    employees.forEach(employee => {
      const card = node('button', 'manpower-employee-card active-headcount-employee-card');
      card.type = 'button';
      card.dataset.empNo = employee.empNo;
      card.setAttribute('aria-label', `View employee details for ${employeeCardHeading.text(employee.empNo, employee.name)}`);

      const identity = node('span', 'manpower-employee-identity');
      identity.append(node('span', 'employee-name', employeeCardHeading.text(employee.empNo, employee.name)));
      if (shiftDate) {
        identity.append(node('span', 'present-shift', `${shiftDate} • ${employee.shift}`));
      } else if (tile === 'noshow') {
        identity.append(node('span', 'no-show-position', `${employee.grade} • ${employee.position}`));
      }
      const details = node('span', 'manpower-employee-card-details');
      for (const [label, key] of cardFields) {
        const row = node('span', 'manpower-employee-card-row');
        row.append(node('span', '', label), node('strong', 'active-headcount-employee-' + key, employee[key]));
        details.append(row);
      }
      card.append(identity, details);
      card.addEventListener('click', () => openEmployeeDetails(employee, card));
      list.append(card);
    });
  }

  function setPageInert(inert) {
    const overlay = $('activeHeadcountEmployeeOverlay');
    if (inert) {
      if (state.inertedElements.length) return;
      const previewBar = document.querySelector('preview-top-bar');
      const targets = [
        ...(previewBar ? [previewBar] : []),
        ...[...overlay.parentElement.children].filter(element => element !== overlay)
      ];
      state.inertedElements = targets.map(element => ({ element, inert: element.inert }));
      targets.forEach(element => { element.inert = true; });
      return;
    }
    state.inertedElements.forEach(({ element, inert: previous }) => {
      if (element.isConnected) element.inert = previous;
    });
    state.inertedElements = [];
  }

  function employeeInitials(name) {
    return String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('') || '?';
  }

  function openEmployeeDetails(employee, trigger) {
    const values = [
      ['Employee No.', formatEmployeeNumber(employee.empNo)],
      ['Name', employee.name],
      ['Position', employee.position]
    ];
    if (workforce) {
      values.push(
        ['Department', employee.department],
        ['Date', formatDate(report.asAt)],
        ['Shift', employee.shift],
        ['Attendance', employee.reason ? 'No Show' : 'Present'],
        ['Clock In', employee.clocking]
      );
      if (employee.reason) values.push(['Reason', employee.reason]);
      if (employee.otPlan) values.push(['OT Plan', employee.otPlan]);
    } else values.push(
      ['Superior', employee.superior],
      ['Job', employee.job],
      ['Company', employee.company],
      ['Branch', employee.branch],
      ['Base', employee.base],
      ['Division', employee.division],
      ['Department', employee.department],
      ['Section', employee.section],
      ['Cost Center', employee.costCenter],
      ['Line', employee.line],
      ['Service Years', Number(employee.serviceYears).toFixed(2)]
    );
    const body = $('activeHeadcountEmployeeDetails').tBodies[0];
    body.replaceChildren();
    values.forEach(([label, value]) => {
      const row = node('tr');
      const heading = node('th', '', label);
      heading.scope = 'row';
      row.append(heading, node('td', '', value || '—'));
      body.append(row);
    });

    const portrait = $('activeHeadcountEmployeePortrait');
    portrait.replaceChildren();
    if (employee.photo) {
      const image = node('img');
      image.src = employee.photo;
      image.alt = `${employee.name} portrait`;
      image.addEventListener('error', () => {
        const avatar = node('span', 'manpower-employee-avatar active-headcount-employee-avatar', employeeInitials(employee.name));
        avatar.setAttribute('aria-hidden', 'true');
        portrait.replaceChildren(avatar);
      }, { once: true });
      portrait.append(image);
    } else {
      const avatar = node('span', 'manpower-employee-avatar active-headcount-employee-avatar', employeeInitials(employee.name));
      avatar.setAttribute('aria-hidden', 'true');
      portrait.append(avatar);
    }

    state.employeeTrigger = trigger;
    const overlay = $('activeHeadcountEmployeeOverlay');
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    setPageInert(true);
    $('activeHeadcountEmployeeClose').focus({ preventScroll: true });
  }

  function closeEmployeeDetails(restoreFocus = true) {
    const overlay = $('activeHeadcountEmployeeOverlay');
    if (overlay.hidden) return;
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    setPageInert(false);
    if (restoreFocus && state.employeeTrigger?.isConnected) {
      state.employeeTrigger.focus({ preventScroll: true });
    }
  }

  function showView(view) {
    state.view = view;
    $('activeHeadcountChartView').hidden = view !== 'chart';
    $('activeHeadcountSummaryView').hidden = view !== 'summary';
    $('activeHeadcountStaffView').hidden = view !== 'staff';
    $('activeHeadcountTitle').textContent = view === 'summary'
      ? 'Staff Summary By ' + groupLabel
      : view === 'staff'
        ? state.selectedStatus.label + (workforce ? ' Staff Records' : ' Active Staff Records')
        : title;
    $('activeHeadcountBack').setAttribute('aria-label', view === 'chart'
      ? (workforce ? 'Back to Attendance & OT' : 'Back to Employee and Career')
      : 'Back to previous ' + title + ' view');
    document.querySelector('main').scrollTop = 0;
  }

  function showStaff(status, trigger) {
    state.selectedStatus = status;
    state.statusTrigger = trigger;
    renderStaff(status);
    showView('staff');
    $('activeHeadcountStatus').textContent = `${status.count} ${status.label} ${staffLabel} records shown.`;
  }

  function trapModalFocus(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeEmployeeDetails();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = [...$('activeHeadcountEmployeeOverlay').querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')]
      .filter(element => !element.disabled && element.getClientRects().length);
    if (!controls.length) return;
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function updateDashboardLink() {
    const path = !workforce ? '../../index.html?scope=team'
      : params.get('from') === 'attendance' ? '../../../../attendance.html?scope=team'
      : '../../../attendance/options/team.html';
    const dashboard = new URL(path, location.href);
    dashboard.searchParams.set('theme', document.documentElement.dataset.theme);
    if (workforce) dashboard.searchParams.set('returnTile', tile);
    $('activeHeadcountBack').href = dashboard.href;
  }

  function renderReport() {
    const chart = $('activeHeadcountChartView');
    const heading = (workforce ? 'Headcount' : title) + ' by ' + groupLabel;
    chart.setAttribute('aria-label', title + ' chart');
    chart.querySelector('h2').textContent = heading;
    $('activeHeadcountChartDonut').setAttribute('aria-label', heading);
    const note = chart.querySelector('.staff-list-chart-note');
    note.hidden = Boolean(workforce && total);
    note.textContent = total ? groupLabel + ' distribution as at the selected date'
      : 'No employees match the current filter.';
    const legend = chart.querySelector('.staff-list-legend-card');
    legend.hidden = !total;
    legend.setAttribute('aria-label', heading + ' legend');
    legend.querySelector('.staff-list-legend-head span').textContent = groupLabel;
    $('activeHeadcountDetails').disabled = !total;
    const summary = $('activeHeadcountSummaryView');
    summary.setAttribute('aria-label', heading);
    summary.querySelector('table').setAttribute('aria-label', heading);
    summary.querySelector('th').textContent = groupLabel;
    $('activeHeadcountStaffView').setAttribute('aria-label', title + ' staff records');
    renderChart();
    renderSummary();
  }

  function init() {
    if (workforce) {
      document.title = 'PeopleHCM - ' + title;
      showView('chart');
    }
    initHeadcountFilter({
      chart: $('activeHeadcountChartView'),
      records: report.employees,
      statuses: report.statuses,
      statusLabel: report.groupLabel,
      onApply(result) {
        ({ groupLabel, groups, total } = result);
        renderReport();
      }
    });
    updateDashboardLink();
    $('activeHeadcountDetails').addEventListener('click', () => {
      showView('summary');
      $('activeHeadcountStatus').textContent = `${groups.length} groups shown by ${groupLabel}.`;
    });
    $('activeHeadcountBack').addEventListener('click', event => {
      if (state.view === 'chart') {
        updateDashboardLink();
        if (workforce) {
          // Return to the existing dashboard entry so its Back button doesn't reopen this report.
          const nav = window.navigation;
          const previous = nav?.entries()[nav.currentEntry.index - 1]?.url || document.referrer;
          if (previous && new URL(previous).pathname === event.currentTarget.pathname) {
            event.preventDefault();
            history.back();
          }
        }
        return;
      }
      event.preventDefault();
      if (state.view === 'staff') {
        showView('summary');
        state.statusTrigger?.focus({ preventScroll: true });
      } else {
        showView('chart');
        $('activeHeadcountDetails').focus({ preventScroll: true });
      }
    });
    $('activeHeadcountEmployeeClose').addEventListener('click', () => closeEmployeeDetails());
    $('activeHeadcountEmployeeOverlay').addEventListener('click', event => {
      if (event.target === event.currentTarget) closeEmployeeDetails();
    });
    $('activeHeadcountEmployeeOverlay').addEventListener('keydown', trapModalFocus);
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
