/* The approval pages supply their own routing levels and recorded audit events. */
window.PQWorkflow = (() => {
  const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const clockFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false });
  let sequence = 0;

  function element(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text != null) result.textContent = text;
    return result;
  }

  function button(className, label) {
    const result = element('button', className, label);
    result.type = 'button';
    return result;
  }

  function timestamp(date, time) {
    const raw = String(date || '').trim();
    // Existing workflows store ISO timestamps, local dates, and DD/MM/YYYY dates.
    const normalized = raw.replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/, (_, d, m, y) =>
      y + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0'));
    const dayOnly = /^\d{4}-\d\d-\d\d$/.test(normalized);
    const instant = new Date(dayOnly ? normalized + 'T00:00:00' : normalized);
    if (Number.isNaN(instant.getTime())) {
      return { day: raw, time: time || '' };
    }
    const day = dayFormat.format(instant);
    return { day, time: time || (/[T\s]\d{1,2}:\d{2}/.test(raw) ? clockFormat.format(instant) : '') };
  }

  function badge(label, kind) {
    const result = element('span', 'workflow-badge workflow-badge-' + kind);
    if (kind === 'complete') {
      const check = element('span', '', '✓');
      check.setAttribute('aria-hidden', 'true');
      result.append(check);
    }
    result.append(label);
    return result;
  }

  function identity(person) {
    const info = element('span', 'workflow-person-info');
    info.append(element('strong', '', person.name || person.id || person.role));
    if (person.name) info.append(element('small', '', person.id || 'Employee no. unavailable'));
    if (person.status) info.append(element('small', '', person.status));
    return info;
  }

  function backupDetails(backups, primary) {
    const details = element('details', 'workflow-backup');
    const summary = element('summary', 'workflow-person-row');
    if (primary) summary.append(identity(primary));
    const toggle = element('span', 'workflow-backup-toggle');
    toggle.append(element('span', 'workflow-when-closed', 'View backup'), element('span', 'workflow-when-open', 'Hide backup'));
    summary.append(toggle);
    details.append(summary);
    for (const { person, label } of backups) {
      const delegate = element('div', 'workflow-delegate');
      delegate.append(element('small', '', label), identity(person));
      details.append(delegate);
    }
    return details;
  }

  function roster(approvers, listId) {
    const group = element('div', 'workflow-roster');
    const list = element('ul');
    list.id = listId;
    approvers.forEach((person, index) => {
      const row = element('li');
      row.hidden = index >= 3;
      if (person.backups.length) {
        row.append(backupDetails(person.backups, person));
      } else {
        const entry = element('div', 'workflow-person-row');
        entry.append(identity(person));
        entry.append(element('small', 'workflow-no-backup', 'No backup assigned'));
        row.append(entry);
      }
      list.append(row);
    });
    group.append(list);
    if (approvers.length > 3) {
      const count = approvers.length - 3;
      const label = 'Show ' + count + ' more ' + (count === 1 ? 'approver' : 'approvers');
      const more = button('workflow-more');
      const text = element('span', '', label);
      const arrow = element('span', 'workflow-more-arrow', '↓');
      arrow.setAttribute('aria-hidden', 'true');
      more.append(text, arrow);
      more.setAttribute('aria-controls', list.id);
      more.setAttribute('aria-expanded', 'false');
      more.addEventListener('click', () => {
        const expand = more.getAttribute('aria-expanded') === 'false';
        Array.from(list.children).slice(3).forEach(row => { row.hidden = !expand; });
        more.setAttribute('aria-expanded', String(expand));
        text.textContent = expand ? 'Show fewer approvers' : label;
      });
      group.append(more);
    }
    return group;
  }

  function groupApprovalLevels(levels) {
    const groups = new Map();
    const steps = levels.map(level => {
      const label = String(level.label || level.title || '').trim();
      const numberedLabel = /^level\s+(\d+)\b\s*[:–—-]?\s*(.*)$/i.exec(label);
      const ordinal = /^(?:level\s+)?(\d+)$/i.exec(String(level.levelNumber ?? level.levelNo ?? level.level ?? '').trim());
      const number = Number(ordinal?.[1] ?? numberedLabel?.[1]);
      return { level, number: Number.isSafeInteger(number) && number > 0 ? number : null,
        description: numberedLabel ? numberedLabel[2] : label };
    });
    const reserved = new Set(steps.map(step => step.number));
    let nextNumber = 1;
    for (const step of steps) {
      let number = step.number;
      if (number === null) {
        while (reserved.has(nextNumber)) nextNumber++;
        number = nextNumber++;
      }
      if (!groups.has(number)) groups.set(number, []);
      groups.get(number).push(step);
    }
    return [...groups].sort(([left], [right]) => left - right);
  }

  function sameApprover(left, right) {
    if (left.id || right.id) return left.id === right.id;
    if (left.name || right.name) return Boolean(left.name && left.name === right.name);
    return !left.id && !right.id && left.role === right.role;
  }

  function fillRecordedEmployeeNumbers(people, directory) {
    const directoryNumbers = new Map(directory.map(person => [person.name.toLowerCase(), person.id]));
    const numbers = new Map();
    for (const { name, id } of people) {
      if (!name || !id) continue;
      const key = name.toLowerCase();
      if (!numbers.has(key)) numbers.set(key, id);
      else if (numbers.get(key) !== id) numbers.set(key, '');
    }
    for (const person of people) {
      if (person.name && !person.id) {
        const key = person.name.toLowerCase();
        person.id = numbers.get(key) ?? directoryNumbers.get(key) ?? '';
      }
    }
  }

  function levelApprovers(steps, requestBackup) {
    const people = new Map();
    for (const { approvers, levelBackups = [], description } of steps) {
      for (const person of approvers) {
        const key = person.id ? 'id:' + person.id : person.name ? 'name:' + person.name : 'role:' + person.role;
        if (!people.has(key)) people.set(key, { ...person, backups: [] });
        const entry = people.get(key);
        if (!entry.name && person.name) entry.name = person.name;
        let backups = person.backup;
        let label = 'Backup approver';
        if (!backups.length && levelBackups.length) {
          backups = levelBackups;
          label = 'Level backup';
        } else if (!backups.length && requestBackup) {
          backups = [requestBackup];
          label = 'Request backup';
        }
        if (steps.length > 1 && description && label !== 'Request backup') label += ' · ' + description;
        for (const backup of backups) {
          if (!entry.backups.some(item => item.label === label && sameApprover(item.person, backup))) {
            entry.backups.push({ person: backup, label });
          }
        }
      }
    }
    return [...people.values()];
  }

  function assignmentCount(people) {
    const named = people.filter(person => person.id || person.name).length;
    const roles = people.length - named;
    const counts = [];
    if (named || !roles) counts.push(named + (named === 1 ? ' approver' : ' approvers'));
    if (roles) counts.push(roles + (roles === 1 ? ' assigned role' : ' assigned roles'));
    return counts.join(' · ');
  }

  function stageBadge(status) {
    const labels = { complete: 'Complete', active: 'Active now', upcoming: 'Upcoming' };
    return Object.hasOwn(labels, status) ? badge(labels[status], status) : badge(status, 'neutral');
  }

  function groupStatus(steps) {
    const statuses = steps.map(({ level }) => level.status);
    if (statuses.includes('active')) return 'active';
    if (statuses.every(status => status === statuses[0])) return statuses[0];
    const complete = statuses.filter(status => status === 'complete').length;
    if (complete) return complete + ' of ' + steps.length + ' complete';
    return '';
  }

  function levelGroup(number, steps, prefix, backup) {
    const title = 'Level ' + number;
    const people = levelApprovers(steps, backup);
    const group = element('details', 'workflow-level workflow-level-group');
    group.setAttribute('name', prefix + '-levels');
    group.setAttribute('aria-label', title);
    const summary = element('summary', 'workflow-level-heading');
    const heading = element('span', 'workflow-level-info');
    heading.append(element('strong', '', title), element('small', '', assignmentCount(people)));
    summary.append(heading);
    const status = groupStatus(steps);
    if (status) summary.append(stageBadge(status));
    if (status === 'active') summary.setAttribute('aria-current', 'step');
    const chevron = element('span', 'workflow-chevron');
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(chevron);
    group.append(summary);
    if (people.length) group.append(roster(people, prefix + '-level-' + number + '-roster'));
    else group.append(element('p', 'workflow-step-meta', 'No approver recorded'));
    for (const { levelBackups, approvers } of steps) {
      if (!levelBackups.length || approvers.some(person => !person.backup.length)) continue;
      const backups = levelBackups.map(person => ({ person, label: 'Level backup' }));
      if (backups.length) group.append(backupDetails(backups));
    }
    return group;
  }

  function approvalPanel(model, prefix, events) {
    const { status, submitted } = model;
    const [backup] = workflowApprovers(model.backup);
    const assigned = workflowAssignedApprovers(model);
    const levels = (workflowRecordedLevels(model) || []).filter(Boolean)
      .map(level => typeof level === 'string' ? { label: level } : level);
    if (!levels.length && assigned.length) levels.push({ label: model.reviewLabel || 'Approval', approvers: assigned });
    const groups = groupApprovalLevels(levels);
    const card = element('section', 'workflow-card workflow-steps');
    const header = element('div', 'workflow-card-head');
    header.append(element('h2', '', 'Approval Steps'));
    const chips = element('div', 'workflow-badges');
    const active = groups.find(([, steps]) => steps.some(step => step.level.status === 'active'));
    const pending = /^(pending|pending approval|awaiting approval)$/i.test(status || '');
    const state = pending ? 'Awaiting Approval' : status;
    const consecutive = groups.every(([number], index) => number === index + 1);
    const progress = active ? 'Level ' + active[0] + (consecutive ? ' of ' + groups.length : '') : '';
    if (state || progress) {
      const kind = pending || progress ? 'active' : /^(submitted|approved|complete[d]?)$/i.test(state) ? 'complete' : 'neutral';
      const progressBadge = badge([state, progress].filter(Boolean).join(' · '), kind);
      if (kind === 'active') {
        const clock = element('span', 'workflow-clock');
        clock.setAttribute('aria-hidden', 'true');
        progressBadge.prepend(clock);
      }
      chips.append(progressBadge);
    } else if (submitted || events.some(event => /\bsubmitted\b/i.test(event.action))) {
      chips.append(badge('Submitted', 'complete'));
    }
    if (chips.childElementCount) header.append(chips);
    card.append(header);
    const listedPeople = [];
    const backups = backup ? [backup] : [];
    for (const [, steps] of groups) {
      for (const step of steps) {
        const level = step.level;
        let people = workflowAssignedApprovers(level);
        if (!people.length && (level.name || level.employeeName || level.approverName || level.empNo)) people = workflowApprovers(level);
        if (!people.length && levels.length === 1) people = assigned;
        step.approvers = people;
        step.levelBackups = workflowApprovers(level.backup);
        backups.push(...step.levelBackups);
        listedPeople.push(...people);
      }
    }
    const reviewers = [...new Set([...assigned, ...listedPeople])];
    for (const person of reviewers) {
      person.backup = workflowApprovers(person.backup);
      backups.push(...person.backup);
    }
    fillRecordedEmployeeNumbers([...reviewers, ...backups], workflowApprovers(model.approverDirectory));
    for (const [number, steps] of groups) {
      card.append(levelGroup(number, steps, prefix, backup));
    }
    const requestApprovers = assigned.filter(person => !listedPeople.some(listed => sameApprover(listed, person)));
    if (requestApprovers.length) {
      const block = element('div', 'workflow-level workflow-request-approvers');
      const people = levelApprovers([{ approvers: requestApprovers }], backup);
      block.append(element('h3', '', 'Request approvers'), roster(people, prefix + '-request-roster'));
      card.append(block);
    }
    if (backup) {
      const block = element('div', 'workflow-level');
      block.append(backupDetails([{ person: backup, label: 'Request backup' }]));
      card.append(block);
    }
    return card;
  }

  function historyNote(event, employeeId) {
    if (/^(?:submitted|resubmitted)$/i.test(event.action)) return '';
    if (!event.note || !employeeId) return event.note;
    // Older attendance records store named comments together in one text field.
    return String(event.note).split(/(?=\[Comment by )/i).filter(part => {
      const author = /^\[Comment by [^\]]*\(([^)]+)\)\]/i.exec(part);
      return !author || author[1].trim().toUpperCase() !== employeeId;
    }).join('').trim();
  }

  function structuredHistoryEntries(events) {
    const submitter = workflowActorName(events.find(event => /^submitted$/i.test(event.action))?.actor);
    const employeeId = /^([^\s]+)\s+-\s+/.exec(submitter)?.[1].toUpperCase();
    return events.map(event => {
      const { day, time } = timestamp(event.date, event.time);
      const action = String(event.action || '').trim();
      const actor = workflowActorName(event.actor);
      let text;
      if (/^(submitted|resubmitted|approved|rejected|declined|cancelled|canceled|withdrawn|completed)$/i.test(action)) {
        text = (actor || 'Request') + ' ' + action.toLowerCase();
      } else if (/^draft$/i.test(action)) {
        text = actor ? actor + ' saved a draft' : 'Draft saved';
      } else if (/^(?:resubmit|to resubmit|pending (?:for )?resubmission|pending resubmit|resubmission requested)$/i.test(action)) {
        text = actor ? actor + ' requested resubmission' : 'The request was returned for resubmission';
      } else {
        text = [action, actor].filter(Boolean).join(' · ') || 'Activity recorded';
      }
      if (day) text += ' on ' + day;
      if (time) text += (day ? ' ' : ' at ') + time;
      return {
        text,
        note: [event.requestType, event.reference, historyNote(event, employeeId)].filter(Boolean).join(' · ')
      };
    });
  }

  function textHistoryEntries(text) {
    const lines = text.split(/\r\n?|\n|\\r\\n|\\n/).map(line => line.trim()).filter(Boolean);
    const marker = /^[-•*](?:\s+|$)/;
    const dated = /^(.*?)\s+on\s+(\d{1,2}\s+[a-z]{3,9}\s+\d{4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s+[ap]m)?)?)$/i;
    const submitted = lines.map(line => line.replace(marker, '')).find(line => /\s+submitted\s+on\s/i.test(line));
    const requester = submitted?.split(/\s+submitted\s+on\s/i)[0].trim().toLowerCase();
    const requesterId = /^([^\s]+)\s+-\s+/.exec(requester || '')?.[1];
    const entries = [];
    let inEmployeeComment = false;
    for (const line of lines) {
      let content = line.replace(marker, '').trim();
      if (marker.test(line) || dated.test(content)) inEmployeeComment = false;
      const named = /\[Comment by\s+([^\]]+)\]/i.exec(content);
      const employeeLabel = /(?:^|\s)\[?(?:employee|applicant) comments?(?:\]|\s*:)/i.exec(content);
      if (named || employeeLabel) {
        const author = named?.[1].replace(/\s*\([^)]*\)$/, '').trim().toLowerCase();
        const authorId = named && /\(([^)]+)\)$/.exec(named[1])?.[1].trim().toLowerCase();
        inEmployeeComment = Boolean(employeeLabel || (requester && (requester === author || requester.endsWith(' - ' + author))) ||
          (requesterId && authorId === requesterId));
        if (inEmployeeComment) content = content.slice(0, (employeeLabel || named).index).trim();
      } else if (inEmployeeComment) continue;
      if (!content) continue;
      entries.push({ text: content });
    }
    return entries;
  }

  function historyPanel(response, events) {
    const card = element('section', 'workflow-card workflow-history');
    const header = element('div', 'workflow-card-head');
    header.append(element('h2', '', 'Workflow History'));
    card.append(header);
    const text = typeof response === 'string' ? response : response?.data;
    if (response?.success === false || (text != null && typeof text !== 'string')) {
      card.append(element('p', 'workflow-empty', 'Workflow history is unavailable.'));
      return card;
    }
    const entries = response === undefined ? structuredHistoryEntries(events) : textHistoryEntries(text || '');
    if (!entries.length) {
      card.append(element('p', 'workflow-empty', 'No workflow history recorded.'));
      return card;
    }
    const list = element('ol', 'workflow-history-list');
    list.setAttribute('role', 'list');
    for (const entry of entries) {
      const item = element('li', 'workflow-event');
      item.append(element('p', 'workflow-event-text', entry.text));
      if (entry.note) item.append(element('p', 'workflow-event-note', entry.note));
      list.append(item);
    }
    card.append(list);
    return card;
  }

  function render(container, model) {
    const prefix = 'workflow-view-' + (++sequence);
    const tablist = element('div', 'workflow-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Workflow sections');
    const tabs = [];
    const panels = [];

    function select(index) {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
    }

    ['Approval', 'History'].forEach((label, i) => {
      const tab = button('workflow-tab', label);
      const panel = element('div', 'workflow-panel');
      tab.id = prefix + '-tab-' + i;
      panel.id = prefix + '-panel-' + i;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', event => {
        const target = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: 0, End: 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        select(target);
        tabs[target].focus();
      });
      tabs.push(tab);
      panels.push(panel);
      tablist.append(tab);
    });
    const events = Array.isArray(model.events) ? model.events : [];
    panels[0].append(approvalPanel(model, prefix, events));
    panels[1].append(historyPanel(workflowHistoryResponse(model), events));
    select(0);
    container.classList.add('workflow-view');
    container.replaceChildren(tablist, ...panels);
  }

  return { render };
})();
