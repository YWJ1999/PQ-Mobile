(() => {
  'use strict';
  const grid = document.getElementById('workplaceCalendarGrid');
  if (!grid) return;
  const monthTitle = document.getElementById('workplaceCalendarMonth');
  const dayDetails = document.getElementById('workplaceDayDetails');
  const dayBookings = document.getElementById('workplaceDayBookings');
  const store = window.BookResourceStore;
  const loadError = document.getElementById('workplaceCalendarError');
  const filterOverlay = document.getElementById('workplaceCalendarFilterOverlay');
  const filterForm = document.getElementById('workplaceCalendarFilterForm');
  const filterSummary = document.getElementById('workplaceCalendarFilterSummary');
  const filterError = document.getElementById('workplaceCalendarFilterError');
  const filterDefaults = { resource: '', startTime: '', endTime: '', show: '' };
  let filters = { ...filterDefaults };
  let filterInerted = [];
  let bookings = [];
  const current = new Date();
  const today = new Date(current.getFullYear(), current.getMonth(), current.getDate(), 12);
  let selected = new Date(today);
  let month = new Date(today.getFullYear(), today.getMonth(), 1, 12);
  const isoDate = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const fullDate = date => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  store.resources.forEach(resource => {
    filterForm.elements.resource.append(new Option(resource.name, resource.id));
  });

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function filteredBookings() {
    return bookings.filter(record =>
      (!filters.resource || record.resource === filters.resource)
      && (!filters.startTime || record.startTime >= filters.startTime)
      && (!filters.endTime || record.endTime <= filters.endTime)
      && (!filters.show || record.status === filters.show)
    );
  }

  function selectedBookings() {
    return filteredBookings().filter(record => record.date === isoDate(selected));
  }

  function bookingStatusTag(status) {
    return status === 'plan'
      ? node('span', 'status-pill draft', 'Plan')
      : node('span', 'status-pill approved', 'Confirmed');
  }

  function renderDayDetails() {
    const date = document.getElementById('workplaceDayDate');
    date.dateTime = isoDate(selected);
    date.textContent = selected.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('workplaceDayToday').hidden = date.dateTime !== isoDate(today);
    const records = selectedBookings().sort((a, b) => a.startTime.localeCompare(b.startTime));
    dayBookings.replaceChildren();
    for (const record of records) {
      const row = node('div', 'workplace-day-booking');
      const icon = node('span', 'workplace-day-icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(node('i', 'fa-regular fa-clock'));
      const copy = node('span', 'workplace-day-copy');
      const resource = store.resources.find(item => item.id === record.resource);
      copy.append(node('strong', '', resource.name), bookingStatusTag(record.status), node('small', '', `${record.startTime} – ${record.endTime}`));
      if (record.purpose.trim()) copy.append(node('small', '', `Purpose: ${record.purpose.trim()}`));
      row.append(icon, copy);
      dayBookings.append(row);
    }
    if (!records.length && loadError.hidden) dayBookings.append(node('p', 'workplace-day-empty', 'No bookings for this date.'));
  }

  function renderFilterSummary() {
    const resource = store.resources.find(item => item.id === filters.resource)?.name || 'All Resources';
    const time = filters.startTime && filters.endTime
      ? `${filters.startTime} – ${filters.endTime}`
      : filters.startTime ? `From ${filters.startTime}` : filters.endTime ? `Until ${filters.endTime}` : 'All Times';
    const show = filters.show === 'plan' ? 'Plan' : filters.show === 'confirmed' ? 'Confirmed' : 'All Bookings';
    filterSummary.textContent = [resource, time, show].join(' • ');
  }

  function render() {
    try {
      store.ensureCalendarSamples();
      bookings = store.list();
      loadError.hidden = true;
    } catch {
      bookings = [];
      loadError.textContent = 'Unable to load resource bookings. Please try again.';
      loadError.hidden = false;
    }
    const counts = new Map();
    filteredBookings().forEach(record => counts.set(record.date, (counts.get(record.date) || 0) + 1));
    renderFilterSummary();
    monthTitle.textContent = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    grid.setAttribute('aria-label', monthTitle.textContent + ' dates');
    const firstWeekday = (month.getDay() + 6) % 7;
    const monthLength = new Date(month.getFullYear(), month.getMonth() + 1, 0, 12).getDate();
    const length = Math.ceil((firstWeekday + monthLength) / 7) * 7;
    const selectedVisible = selected.getFullYear() === month.getFullYear() && selected.getMonth() === month.getMonth();
    const tabDate = selectedVisible ? isoDate(selected) : isoDate(month);
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < length; index++) {
      const date = new Date(month.getFullYear(), month.getMonth(), index - firstWeekday + 1, 12);
      const key = isoDate(date);
      const isToday = key === isoDate(today);
      const isSelected = key === isoDate(selected);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cal-day-cell' + (date.getMonth() !== month.getMonth() ? ' other-month' : '') + (isToday ? ' is-today' : '') + (isSelected ? ' selected' : '');
      button.dataset.date = key;
      button.tabIndex = key === tabDate ? 0 : -1;
      const count = counts.get(key) || 0;
      button.setAttribute('aria-label', fullDate(date) + (isToday ? ', Today' : '') + (count ? `, ${count} resource booking${count === 1 ? '' : 's'}` : ''));
      button.classList.toggle('has-bookings', count > 0);
      button.setAttribute('aria-controls', dayDetails.id);
      button.setAttribute('aria-pressed', String(isSelected));
      if (isToday) button.setAttribute('aria-current', 'date');
      const number = document.createElement('span');
      number.className = 'cal-date-num';
      number.textContent = date.getDate();
      button.append(number);
      if (count) button.append(node('span', 'workplace-booking-count', count));
      fragment.append(button);
    }
    grid.replaceChildren(fragment);
    if (!dayDetails.hidden) renderDayDetails();
  }

  function selectDate(date, revealDetails = false) {
    selected = date;
    month = new Date(date.getFullYear(), date.getMonth(), 1, 12);
    dayDetails.hidden = false;
    render();
    const button = grid.querySelector(`[data-date="${isoDate(date)}"]`);
    button.focus({ preventScroll: true });
    const scroller = document.querySelector('.admin-content');
    const target = (revealDetails ? dayDetails : button).getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    const navigation = document.querySelector('.bottom-nav');
    const visibleBottom = Math.min(viewport.bottom, navigation ? navigation.getBoundingClientRect().top : viewport.bottom);
    if (target.top < viewport.top) scroller.scrollTop += target.top - viewport.top - 8;
    else if (target.bottom > visibleBottom) scroller.scrollTop += Math.min(target.top - viewport.top - 8, target.bottom - visibleBottom + 8);
  }

  function parseDate(button) {
    const [year, monthNumber, day] = button.dataset.date.split('-').map(Number);
    return new Date(year, monthNumber - 1, day, 12);
  }

  function shiftMonth(direction) {
    month = new Date(month.getFullYear(), month.getMonth() + direction, 1, 12);
    dayDetails.hidden = true;
    render();
  }

  function openFilter() {
    Object.entries(filters).forEach(([name, value]) => { filterForm.elements[name].value = value; });
    filterError.hidden = true;
    filterOverlay.hidden = false;
    filterOverlay.classList.add('is-open');
    const phone = filterOverlay.parentElement;
    filterInerted = [...phone.children].filter(node => node !== filterOverlay && !node.inert);
    filterInerted.forEach(node => { node.inert = true; });
    filterForm.elements.resource.focus({ preventScroll: true });
  }

  function closeFilter() {
    filterOverlay.classList.remove('is-open');
    filterOverlay.hidden = true;
    filterInerted.forEach(node => { node.inert = false; });
    filterInerted = [];
    document.getElementById('workplaceCalendarFilterTrigger').focus({ preventScroll: true });
  }

  document.getElementById('workplaceCalendarPrevious').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('workplaceCalendarNext').addEventListener('click', () => shiftMonth(1));
  document.getElementById('workplaceCalendarFilterTrigger').addEventListener('click', openFilter);
  document.getElementById('workplaceCalendarCloseFilter').addEventListener('click', closeFilter);
  document.getElementById('workplaceCalendarResetFilter').addEventListener('click', () => {
    filterForm.reset();
    filterError.hidden = true;
  });
  filterForm.addEventListener('submit', event => {
    event.preventDefault();
    const next = Object.fromEntries(Object.keys(filterDefaults).map(name => [name, filterForm.elements[name].value.trim()]));
    if (next.startTime && next.endTime && next.endTime <= next.startTime) {
      filterError.textContent = 'End Time must be later than Start Time.';
      filterError.hidden = false;
      filterForm.elements.endTime.focus();
      return;
    }
    filters = next;
    render();
    closeFilter();
  });
  filterOverlay.addEventListener('click', event => { if (event.target === filterOverlay) closeFilter(); });
  filterOverlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeFilter();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = [...filterForm.querySelectorAll('button, input, select')].filter(control => !control.disabled);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  grid.addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (button) selectDate(parseDate(button), true);
  });
  grid.addEventListener('keydown', event => {
    const button = event.target.closest('button[data-date]');
    if (!button) return;
    const date = parseDate(button);
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (Object.hasOwn(offsets, event.key)) date.setDate(date.getDate() + offsets[event.key]);
    else if (event.key === 'Home') date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    else if (event.key === 'End') date.setDate(date.getDate() + 6 - (date.getDay() + 6) % 7);
    else if (event.key === 'PageUp' || event.key === 'PageDown') {
      const day = date.getDate();
      date.setDate(1);
      date.setMonth(date.getMonth() + (event.key === 'PageUp' ? -1 : 1));
      date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0, 12).getDate()));
    } else return;
    event.preventDefault();
    selectDate(date);
  });
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', event => {
    if (event.key === 'peoplehcm:workplace:book-resource:v1' || event.key === null) render();
  });
  render();
})();
