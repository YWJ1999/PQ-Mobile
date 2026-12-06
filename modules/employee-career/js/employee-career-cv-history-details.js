(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const sections = {
    personal: {title: 'Personal', fields: ['Name', 'Birth Date', 'Age', 'Personal Email', 'Passport #', 'Passport Expiry', 'Driving License', 'Driving License Expiry', 'Marital Status', 'Marriage Date']},
    qualification: {title: 'Qualification', fields: ['Qualification', 'Description', 'Major', 'Institute', 'Other Institute Name', 'CGPA', 'Certificate #', 'Year From', 'Year To', 'Highest', 'Notes']},
    payroll: {title: 'Payroll', fields: ['EPF #', 'Socso #', 'Tax #', 'Tabung Haji #', 'ASB #', 'Spouse EPF #', 'Spouse Tax #', 'Bank', 'Account #', 'Handicap?', 'Spouse Handicap?', 'Spouse Working?']},
    contacts: {title: 'Contacts', fields: ['Company Email', 'Phone #', 'Mobile #', 'Address', 'Postal Code', 'City', 'State', 'Country', 'Emergency Contact #', 'Contact Name', 'Contact Address', 'Contact Postal Code', 'Contact City', 'Contact State', 'Contact Country', 'Remarks']},
    family: {title: 'Family', fields: []}
  };
  const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases = {
    fullname: 'Name', qualificationlevel: 'Qualification', majorfieldofstudy: 'Major',
    institutename: 'Institute', highestqualification: 'Highest', incometax: 'Tax #',
    bankname: 'Bank', bankaccount: 'Account #', bankaccountnumber: 'Account #', accountnumber: 'Account #',
    officephone: 'Phone #', phonenumber: 'Phone #', mobilephone: 'Mobile #', mobilenumber: 'Mobile #',
    passportnumber: 'Passport #', emergencycontactnumber: 'Emergency Contact #',
    emergencycontactname: 'Contact Name', emergencycontactremarks: 'Remarks',
    emergencycontactpostalcode: 'Contact Postal Code', emergencycontactcity: 'Contact City'
  };
  const familyLabels = new Set(['memberfullname', 'relation', 'status', 'rank', 'newnricbirthcert', 'taxstatus', 'allocation', 'beneficiary', 'deletefamilymember']);
  const deletion = change => String(change.fieldId || '').startsWith('family_delete_') || normalize(change.label) === 'deletefamilymember';
  function changeOwner(change) {
    const contactLabels = {em_postcode: 'Contact Postal Code', em_city: 'Contact City', em_state: 'Contact State', em_country: 'Contact Country'};
    const label = contactLabels[change.fieldId] || aliases[normalize(change.label)] || change.label;
    if (Object.hasOwn(sections, change.section)) return {section: change.section, label};
    const fieldId = String(change.fieldId || '');
    if (fieldId.startsWith('qual_')) return {section: 'qualification', label};
    if (/^(fam_|family_delete_)/.test(fieldId) || familyLabels.has(normalize(change.label))) return {section: 'family', label};
    if (/^addressline[123]$/.test(normalize(change.label))) return {section: 'contacts', label};
    const owner = Object.keys(sections).find(key => sections[key].fields.some(field => normalize(field) === normalize(label)));
    return {section: owner || 'personal', label};
  }
  const display = value => value === '' || value == null ? '\u2014' : escape(value);
  const employee = row => `<span class="cv-history-detail-employee"><span class="history-employee-name">${display(row.name || row.employeeName)}</span>${row.empNo ? `<span class="history-employee-id">${escape(formatEmployeeNumber(row.empNo))}</span>` : ''}</span>`;
  const detailRow = (label, content, attributes = '', rowClass = '') => `<div class="cv-history-detail-row${rowClass ? ' ' + rowClass : ''}"><dt>${escape(label)}</dt><dd${attributes}>${content}</dd></div>`;

  const requiredFields = new Set(['Name', 'Birth Date', 'Personal Email', 'Company Email', 'Mobile #']);
  const payrollSwitchFields = new Set(['Handicap?', 'Spouse Handicap?', 'Spouse Working?']);

  function readOnlyTextbox(label, value, rows = 1, valueClass = 'cv-history-field-value') {
    return `<textarea class="change-input-box ${valueClass}" rows="${rows}" readonly aria-label="${escape(label)}" placeholder="—">\n${escape(value)}</textarea>`;
  }

  function yesNoValue(value) {
    const raw = String(value ?? '').trim().toLowerCase();
    return ['yes', 'true', '1'].includes(raw) ? true : ['no', 'false', '0'].includes(raw) ? false : null;
  }

  function payrollSwitch(label, value, changed, previous) {
    const selected = yesNoValue(value);
    const prior = yesNoValue(previous);
    const oldValue = changed && previous != null
      ? `<small class="cv-history-switch-previous">Previous: ${prior === null ? 'Not recorded' : prior ? 'Yes' : 'No'}</small>` : '';
    const control = selected === null ? '<span class="cv-history-field-value">Not recorded</span>'
      : `<span class="change-switch"><input type="checkbox" role="switch" aria-label="${escape(label)}" disabled${selected ? ' checked' : ''}><span class="change-slider" aria-hidden="true"></span></span>`;
    return `<div class="change-toggle-card cv-history-switch-row${changed ? ' cv-history-field-changed' : ''}" data-cv-field="${escape(label)}"><dt class="change-toggle-label">${escape(label)}${oldValue}</dt><dd>${control}</dd></div>`;
  }

  function readOnlyField(label, content, {attributes = '', required = false} = {}) {
    const caption = escape(label);
    const star = required ? ' <span class="change-field-req" aria-hidden="true">*</span>' : '';
    return `<div class="cv-approval-field"><dt class="change-field-label">${caption}${star}</dt><dd${attributes}>${content}</dd></div>`;
  }

  const fieldText = value => Array.isArray(value)
    ? value.map(file => typeof file === 'string' ? file : file?.name).filter(Boolean).join('\n')
    : value;

  function historyDataField(label, value, {fieldLabel = label, changed = false, previous} = {}) {
    const rows = /address|remarks|notes/i.test(fieldLabel) ? 3 : 1;
    const oldValue = changed && previous != null
      ? `<small>Previous</small>${readOnlyTextbox('Previous ' + label, fieldText(previous), rows, 'cv-history-old-value')}` : '';
    return readOnlyField(label, oldValue + readOnlyTextbox(changed ? 'Requested ' + label : label, fieldText(value), rows), {
      attributes: ` data-cv-field="${escape(fieldLabel)}"${changed ? ' class="cv-history-field-changed"' : ''}`,
      required: requiredFields.has(fieldLabel)
    });
  }

  function fieldValues(section, snapshot, changes, options) {
    const fields = sections[section].fields;
    const values = new Map(options.onlyChanges ? [] : fields.map(label => [label, snapshot[label]]));
    if (section === 'qualification' && !options.onlyChanges) {
      for (const label of ['Status', 'Start Date', 'End Date', 'Attachments']) {
        if (Object.hasOwn(snapshot, label)) values.set(label, snapshot[label]);
      }
    }
    for (const change of changes) {
      if (!change || !change.label || deletion(change)) continue;
      const owner = changeOwner(change);
      if (owner.section !== section) continue;
      const label = sections[section].fields.find(field => normalize(field) === normalize(owner.label)) || owner.label;
      values.set(label, {value: change.newVal, previous: change.oldVal, changed: true});
    }
    return [...values].filter(([label]) => normalize(label) !== 'keylevel' && (!options.includeField || options.includeField(label)));
  }

  function fieldRows(row, section, snapshot = row.profile?.[section] || {}, changes = row.changes || [], options = {}) {
    return fieldValues(section, snapshot, changes, options).map(([label, field]) => {
      const structured = field !== null && typeof field === 'object' && Object.hasOwn(field, 'value');
      const value = structured ? field.value : field;
      const changed = structured && field.changed;
      const displayLabel = section === 'contacts' && /^Contact (Postal Code|City|State|Country)$/.test(label) ? label.slice('Contact '.length) : label;
      const caption = label === 'Driving License' ? 'Driving License #' : displayLabel;
      if (!options.approval) {
        const previous = structured ? field.previous : undefined;
        if (section === 'payroll' && payrollSwitchFields.has(label)) return payrollSwitch(caption, value, changed, previous);
        return historyDataField(caption, value, {fieldLabel: label, changed, previous});
      }
      const previous = structured && Object.hasOwn(field, 'previous') ? `<span class="cv-history-previous-value">Previous: ${display(field.previous)}</span>` : '';
      const attrs = ` data-cv-field="${escape(label)}"${changed ? ' class="cv-history-field-changed"' : ''}`;
      return readOnlyField(caption, readOnlyTextbox(caption, fieldText(value)) + previous, {attributes: attrs, required: requiredFields.has(label)});
    }).join('');
  }

  function contactDetails(row, approval) {
    const emergencyFields = new Set(sections.contacts.fields.slice(8).map(normalize));
    const isEmergency = label => emergencyFields.has(normalize(label)) || /^(emergency|contact)/.test(normalize(label));
    const snapshot = row.profile?.contacts || {};
    const changes = row.changes || [];
    return [
      ['correspondence', 'Correspondence Contact', label => !isEmergency(label)],
      ['emergency', 'Emergency Contact', isEmergency]
    ].map(([key, title, includeField]) => {
      const heading = `cv-contact-${key}-heading`;
      const fields = fieldRows(row, 'contacts', snapshot, changes, {approval, includeField});
      return `<section class="cv-history-contact-group" data-cv-contact-group="${key}" aria-labelledby="${heading}"><h3 id="${heading}" class="cv-history-panel-title">${title}</h3><dl class="cv-history-fields">${fields}</dl></section>`;
    }).join('');
  }

  const qualificationFieldValue = field => field !== null && typeof field === 'object' && Object.hasOwn(field, 'value') ? field.value : field;

  function qualificationSummary(record, index, changes) {
    const fields = record?.fields || record || {};
    const changedLabels = new Set();
    Object.entries(fields).forEach(([label, field]) => {
      if (field !== null && typeof field === 'object' && field.changed) changedLabels.add(normalize(label));
    });
    changes.forEach(change => changedLabels.add(normalize(changeOwner(change).label)));
    const qualification = qualificationFieldValue(fields.Qualification) || `Qualification ${index + 1}`;
    const institute = qualificationFieldValue(fields.Institute);
    const yearFrom = qualificationFieldValue(fields['Year From']);
    const yearTo = qualificationFieldValue(fields['Year To']);
    const years = yearFrom && yearTo ? `${yearFrom}-${yearTo}` : yearFrom || yearTo || '';
    const highest = ['yes', 'true', '1'].includes(String(qualificationFieldValue(fields.Highest) ?? '').toLowerCase());
    return {qualification, institute, years, highest, changeCount: changedLabels.size};
  }

  function qualificationCardMeta(summary) {
    const meta = [summary.institute, summary.years].filter(Boolean)
      .map(value => `<span>${escape(value)}</span>`).join('');
    const details = meta ? `<span class=cv-history-qualification-meta>${meta}</span>` : '';
    return `<span class=cv-history-qualification-summary><strong class=cv-history-qualification-name>${escape(summary.qualification)}</strong>${details}</span>`;
  }

  function qualificationCardEnd(summary) {
    const highest = summary.highest ? '<span class=cv-history-qualification-highest>Highest</span>' : '';
    const word = summary.changeCount === 1 ? 'change' : 'changes';
    const count = `${summary.changeCount} ${word}`;
    const icon = `<i class='fa-solid fa-chevron-down cv-history-qualification-chevron' aria-hidden='true'></i>`;
    return `<span class='cv-history-qualification-card-end'>${highest}<span class='cv-history-qualification-count'>${count}</span>${icon}</span>`;
  }

  const qualificationIcon = '<i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>';
  const qualificationDateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});

  function historyQualificationSummary(fields, index) {
    const value = key => qualificationFieldValue(fields.get(key));
    const text = (key, content = value(key)) => `<span${fields.get(key)?.changed ? ' class="qual-history-changed"' : ''}>${display(content)}</span>`;
    const when = (label, yearKey) => {
      const key = value(label) ? label : yearKey;
      const raw = value(key);
      let formatted = raw || '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const date = new Date(raw + 'T00:00:00Z');
        if (Number.isFinite(date.getTime())) formatted = qualificationDateFormat.format(date);
      }
      return `<span><span class="qual-history-date-label">${label}</span><strong>${text(key, formatted)}</strong></span>`;
    };
    const institute = value('Other Institute Name') && (!value('Institute') || /^others?$/i.test(value('Institute'))) ? 'Other Institute Name' : 'Institute';
    const context = ['Major', institute].filter(key => value(key)).map(key => text(key)).join(' • ');
    const highest = ['yes','true','1'].includes(String(value('Highest')).toLowerCase());
    return `<span class="qualification-record-icon">${qualificationIcon}</span>
      <span class="qualification-record-copy">
        <span class="qualification-record-name">${text('Qualification', value('Qualification') || `Qualification ${index + 1}`)}</span>
        ${value('Description') ? `<span class="qualification-record-description">${text('Description')}</span>` : ''}
        ${context ? `<span class="qualification-record-context">${context}</span>` : ''}
      </span>
      <span class="qualification-record-meta"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span>
      <span class="qualification-record-facts">
        <span class="qualification-record-dates">${when('Start Date', 'Year From')}${when('End Date', 'Year To')}</span>
        ${highest ? `<span class="qualification-highest-badge">${text('Highest', 'Highest')}</span>` : ''}
        <span class="qualification-record-score">CGPA <strong>${text('CGPA')}</strong></span>
      </span>`;
  }

  function historyQualificationDetails(fields) {
    const labels = ['Status', 'Description', 'Major', 'Institute', 'Certificate #', 'Notes', 'Highest'];
    const summaryLabels = ['Qualification', 'Start Date', 'End Date', 'Year From', 'Year To', 'CGPA'];
    for (const [label, field] of fields) {
      if (labels.includes(label)) continue;
      if (field?.changed || (!summaryLabels.includes(label) && fieldText(qualificationFieldValue(field)))) labels.push(label);
    }
    return labels.map(label => {
      const field = fields.get(label);
      const format = value => {
        if (label === 'Highest' && /^(yes|true|1)$/i.test(value)) return 'Yes';
        if (label === 'Highest' && /^(no|false|0)$/i.test(value)) return 'No';
        return display(fieldText(value));
      };
      const previous = field?.changed && field.previous != null
        ? `<small class="cv-history-previous-value">Previous: ${format(field.previous)}</small>` : '';
      return `<div class="qualification-detail-row"><dt class="qualification-detail-label">${escape(label)}</dt>
        <dd class="qualification-detail-value" data-cv-field="${escape(label)}">${previous}<span${field?.changed ? ' class="qual-history-changed"' : ''}>${format(qualificationFieldValue(field))}</span></dd></div>`;
    }).join('');
  }

  function qualificationCard(row, record, index, changes, expanded, approval) {
    const toggleId = `cv-qualification-card-toggle-${index + 1}`;
    const panelId = `cv-qualification-card-panel-${index + 1}`;
    const key = escape(record?.id ?? `qualification-${index + 1}`);
    const snapshot = record?.fields || record || {};
    let summaryMarkup, details;
    if (approval) {
      const summary = qualificationSummary(record, index, changes);
      summaryMarkup = qualificationCardMeta(summary) + qualificationCardEnd(summary);
      details = `<dl class="cv-history-fields">${fieldRows(row, 'qualification', snapshot, changes, {approval})}</dl>`;
    } else {
      const fields = new Map(fieldValues('qualification', snapshot, changes, {}));
      summaryMarkup = historyQualificationSummary(fields, index);
      details = `<dl class="cv-history-qualification-detail-list">${historyQualificationDetails(fields)}</dl>`;
    }
    const toggle = `<button type='button' class='${approval ? 'cv-history-qualification-card-toggle' : 'qualification-record-summary'}' id='${toggleId}' aria-expanded='${expanded}' aria-controls='${panelId}' data-qualification-card-toggle='${index}'>${summaryMarkup}</button>`;
    const panel = `<div class='${approval ? 'cv-history-qualification-card-panel' : 'qualification-record-details'}' id='${panelId}' role='region' aria-labelledby='${toggleId}' data-qualification-card-panel='${index}'${expanded ? '' : ' hidden'}>${details}</div>`;
    const cardClass = approval ? `cv-history-qualification-card${expanded ? ' is-expanded' : ''}` : 'qualification-record-card';
    return `<article class='${cardClass}' data-qualification-id='${key}'>${toggle}${panel}</article>`;
  }

  function qualificationCardList(row, records, assigned, approval) {
    const expandedIndex = approval ? Math.max(0, records.findIndex((record, index) => qualificationSummary(record, index, assigned[index]).changeCount > 0)) : 0;
    return records.map((record, index) => (
      qualificationCard(row, record, index, assigned[index], index === expandedIndex, approval)
    )).join('');
  }

  function qualificationGroups(row) {
    const snapshot = row.profile?.qualifications ?? row.profile?.qualification;
    const records = Array.isArray(snapshot) ? snapshot.filter(record => record && typeof record === 'object') : snapshot && typeof snapshot === 'object' ? [snapshot] : [];
    const assigned = records.map(() => []);
    const unscoped = [];
    for (const change of row.changes || []) {
      if (!change?.label || deletion(change) || changeOwner(change).section !== 'qualification') continue;
      if (/^qual_(add|update|delete)_/.test(change.fieldId)) { unscoped.push(change); continue; }
      const id = change.qualificationId ?? change.recordId;
      const fieldIndex = /^qual_(\d+)_/.exec(String(change.fieldId || ''));
      const index = Number.isInteger(change.qualificationIndex) ? change.qualificationIndex : fieldIndex ? Number(fieldIndex[1]) : null;
      let target = -1;
      if (id != null) {
        target = records.findIndex(record => record?.id != null && String(record.id) === String(id));
        if (target === -1) { target = records.length; records.push({id}); assigned.push([]); }
      } else if (index != null && index >= 0 && index < records.length) target = index;
      else if (index == null && records.length === 1) target = 0;
      if (target >= 0) assigned[target].push(change);
      else unscoped.push(change);
    }
    return {records, assigned, unscoped};
  }

  function qualificationFromChange(id, value) {
    if (!value || typeof value !== 'object') return {id, Qualification: String(value ?? '').split(' | ')[0]};
    const fields = Object.entries(value.fields || value);
    const record = {id};
    for (const label of [...sections.qualification.fields, 'Status', 'Start Date', 'End Date', 'Attachments']) {
      const entry = fields.find(([key]) => normalize(key) === normalize(label));
      if (entry) record[label] = entry[1];
    }
    return record;
  }

  function historyQualificationGroups(row, {records, assigned, unscoped}) {
    const current = new Map(records.map((record, index) => [record.id == null ? Symbol() : String(record.id), {record, changes: assigned[index]}]));
    const removed = new Map();
    for (const snapshot of row.profile?.deletedQualifications || []) {
      const id = snapshot.id == null ? Symbol() : String(snapshot.id);
      removed.set(id, {record: snapshot, changes: []});
    }
    const addedIds = new Set();
    const updates = new Map();
    const remaining = [];
    for (const change of unscoped) {
      const match = /^qual_(add|update|delete)_(.+)$/.exec(change.fieldId);
      if (!match) { remaining.push(change); continue; }
      const [, action, id] = match;
      if (action === 'delete') {
        if (!removed.has(id)) removed.set(id, current.get(id) || {record: qualificationFromChange(id, change.oldVal), changes: []});
      } else {
        if (action === 'add') addedIds.add(id);
        else updates.set(id, change);
        if (!current.has(id)) current.set(id, {record: qualificationFromChange(id, change.newVal), changes: []});
      }
    }
    const added = [], existing = [];
    for (const [id, entry] of current) {
      if (removed.has(id)) continue;
      if (addedIds.has(id)) added.push(entry);
      else existing.push(updates.has(id) ? {...entry, changes: [...entry.changes, updates.get(id)]} : entry);
    }
    return {added, existing, deleted: [...removed.values()], unscoped: remaining};
  }

  function qualificationHistoryCards(row, groups) {
    const {added, deleted, unscoped} = historyQualificationGroups(row, groups);
    const count = `${added.length} added · ${deleted.length} deleted`;
    const heading = `<header class="qualification-manager-header"><div class="qualification-manager-heading"><span class="qualification-manager-icon">${qualificationIcon}</span><div><h3 class="form-section-heading">Qualification</h3><span class="qualification-record-count">${count}</span></div></div></header>`;
    let index = 0;
    function group(title, entries, empty) {
      const cards = entries.map(({record, changes}) => {
        const cardIndex = index++;
        return qualificationCard(row, record, cardIndex, changes, cardIndex === 0, false);
      }).join('');
      return `<section class="cv-history-record-group"><h4>${title}</h4>${cards || `<p class="cv-history-record-empty">${empty}</p>`}</section>`;
    }
    return heading + '<div class="qualification-items">' + group('Added Qualifications', added, 'No qualifications added.')
      + group('Deleted Qualifications', deleted, 'No qualifications deleted.') + '</div>'
      + requestedQualificationChanges(row, unscoped, false);
  }

  function requestedQualificationChanges(row, unscoped, approval) {
    return unscoped.length ? `<section class="cv-history-qualification-unscoped"><h4>Requested Qualification Changes</h4><dl class="cv-history-fields">${unscoped.map(change => fieldRows(row, 'qualification', {}, [change], {onlyChanges: true, approval})).join('')}</dl></section>` : '';
  }

  function qualificationRecords(row, groups, layout = 'tabs', approval = false) {
    if (layout === 'cards' && !approval) return qualificationHistoryCards(row, groups);
    const {records, assigned, unscoped} = groups;
    const multiple = records.length > 1;
    const recordKey = (record, index) => String(record?.id ?? `qualification-${index + 1}`);
    const tabs = multiple ? `<div class="cv-history-qualification-tabs" role="tablist" aria-label="Qualification records">${records.map((record, index) => {
      const key = recordKey(record, index);
      return `<button type="button" class="cv-history-qualification-tab${index === 0 ? ' active' : ''}" id="cv-qualification-tab-${index + 1}" role="tab" aria-selected="${index === 0}" aria-controls="cv-qualification-panel-${index + 1}" tabindex="${index === 0 ? '0' : '-1'}" data-qualification-tab="${escape(key)}">Qualification ${index + 1}</button>`;
    }).join('')}</div>` : '';
    const cards = records.map((record, index) => {
      const key = recordKey(record, index);
      const panelAttributes = multiple
        ? ` id="cv-qualification-panel-${index + 1}" role="tabpanel" aria-labelledby="cv-qualification-tab-${index + 1}" data-qualification-panel="${escape(key)}"${index === 0 ? '' : ' hidden'}`
        : '';
      return `<section class="cv-history-qualification-record${multiple ? ' cv-history-qualification-panel' : ''}" data-qualification-id="${escape(key)}"${panelAttributes}><dl class="cv-history-fields">${fieldRows(row, 'qualification', record?.fields || record || {}, assigned[index], {approval})}</dl></section>`;
    }).join('');
    const pending = requestedQualificationChanges(row, unscoped, approval);
    if (layout === 'cards') {
      const count = window.PeopleHcmRecordSummary.formatCount(records.length);
      const heading = `<h3 class="cv-history-panel-title cv-history-qualification-heading"><span>Qualification details</span><span class="cv-history-qualification-total">${count}</span></h3>`;
      const cardList = qualificationCardList(row, records, assigned, approval);
      const items = cardList || (!pending ? '<p class="cv-history-empty-members">No qualification records</p>' : '');
      const content = items ? `<div class="cv-history-qualification-list">${items}</div>` : '';
      return `${heading}${content}${pending}`;
    }
    return `<h3 class="cv-history-panel-title">Qualification details</h3>${tabs}${cards || (!pending ? '<p class="cv-history-empty-members">No qualification records</p>' : '')}${pending}`;
  }

  function familyMembers(row) {
    const family = row.profile?.family || {};
    const removed = (row.changes || []).filter(change => change && deletion(change) && !family.deleted?.some(member => 'family_delete_' + member.id === change.fieldId)).map(change => ({name: change.oldVal, relation: '', changed: true}));
    const deleted = [...(family.deleted || []), ...removed];
    return { deleted, existing: (family.existing || []).filter(member => !deleted.some(other => other.id && member.id ? other.id === member.id : other.name === member.name)) };
  }

  function familyHistoryGroups(row) {
    const family = row.profile?.family || {};
    const added = [...(family.added || [])], deleted = [...(family.deleted || [])], updated = [];
    const current = [...(family.existing || [])], requested = [];
    const matches = (a, b) => a.id != null && b.id != null ? String(a.id) === String(b.id)
      : Boolean(a.name && b.name && a.name === b.name);
    const include = (list, member) => {
      if (!list.some(item => matches(item, member))) list.push(member);
    };
    let fieldChanges = 0;
    for (const change of row.changes || []) {
      if (!change) continue;
      const operation = /^(?:family|fam)_(add|update|delete)_(.+)$/.exec(change.fieldId || '');
      const action = operation?.[1] || ({addfamilymember:'add', updatefamilymember:'update', deletefamilymember:'delete'})[normalize(change.label)];
      if (!action) {
        if (change.label && changeOwner(change).section === 'family') { requested.push(change); fieldChanges++; }
        continue;
      }
      const value = action === 'delete' ? change.oldVal : change.newVal;
      // Older logs may contain only a display summary, with optional fields omitted.
      const fallback = {id: operation?.[2] ?? change.memberId, name: typeof value === 'string' ? value.split(' | ')[0] : ''};
      if (typeof value === 'string' && value.includes(' | ')) fallback.recordedSummary = value;
      const saved = change.member || (value && typeof value === 'object' ? value : null);
      const member = saved ? {...saved, id: saved.id ?? fallback.id} : fallback;
      const snapshot = current.find(item => matches(item, member)) || member;
      if (action === 'delete') include(deleted, snapshot);
      else if (action === 'add') include(added, snapshot);
      else { include(updated, snapshot); include(current, snapshot); requested.push({...change, section:'family'}); }
    }
    const stillPresent = member => !deleted.some(other => matches(other, member));
    const additions = added.filter(stillPresent);
    const existing = current.filter(member => stillPresent(member) && !additions.some(other => matches(other, member)));
    const count = additions.length + deleted.length + fieldChanges
      + existing.filter(member => member.changed || updated.some(other => matches(other, member))).length;
    return {added: additions, deleted, existing, requested, count};
  }

  function familyMemberCard(member, deleted, open) {
    const values = window.EmployeeCareerCVFamilyDetails.historyValues(member);
    const text = key => `<span${values[key].changed ? ' class="cv-family-changed"' : ''}>${display(values[key].value)}</span>`;
    const rows = [['Relationship', 'Relation'], ['Birth Date'], ['Rank'], ['New NRIC #', 'New NRIC'], ['Birth Cert #', 'Birth Cert'],
      ['Member Employee No.'], ['Tax Status'], ['Allocation', 'Allocation%'], ['Beneficiary']];
    if (values.Status.value !== '—' || values.Status.changed) rows.push(['Status']);
    if (values.Attachment.value || values.Attachment.changed) rows.push(['Attachments', 'Attachment']);
    return `<details class="family-record-card" name="cv-history-family-members"${open ? ' open' : ''}>
      <summary class="family-record-summary">
        <span class="family-record-icon"><i class="fa-solid fa-user" aria-hidden="true"></i></span>
        <span class="family-record-copy">
          <span class="family-record-name">${text('Name')}</span>
          ${values['Member Employee No.'].value !== '—' ? `<span class="family-record-employee-id">${text('Member Employee No.')}</span>` : ''}
          <span class="family-record-relation">${text('Relation')}</span>
          ${values.Beneficiary.value === 'Yes' ? '<span class="family-beneficiary-badge">Beneficiary</span>' : ''}
          ${deleted ? '<span class="cv-family-deleted-badge">Deleted</span>' : ''}
        </span>
        <span class="family-record-meta"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span>
      </summary>
      <div class="family-record-details"><dl class="cv-family-detail-list">${rows.map(([label, key = label]) =>
        `<div class="family-detail-row"><dt class="family-detail-label">${label}</dt><dd class="family-detail-value">${text(key)}</dd></div>`).join('')}${member.recordedSummary ? `<div class="family-detail-row"><dt class="family-detail-label">Recorded Summary</dt><dd class="family-detail-value">${escape(member.recordedSummary)}</dd></div>` : ''}</dl></div>
    </details>`;
  }

  function familyHistoryCards({added, deleted}) {
    const count = `${added.length} added · ${deleted.length} deleted`;
    const groups = [['Added Family Members', added, 'No added family members'], ['Deleted Family Members', deleted, 'No deleted family members']];
    const first = groups.find(([, members]) => members.length)?.[1];
    const content = groups.map(([title, members, empty]) => {
      const cards = members.map((member, index) => familyMemberCard(member, members === deleted, members === first && index === 0)).join('');
      return `<section class="cv-history-record-group"><h4>${title}</h4>${cards || `<p class="cv-history-record-empty">${empty}</p>`}</section>`;
    }).join('');
    return `<header class="family-manager-header"><div class="family-manager-heading">
      <span class="family-manager-icon"><i class="fa-solid fa-people-roof" aria-hidden="true"></i></span>
      <div><h3 class="form-section-heading">Family</h3><span class="family-record-count">${count}</span></div>
    </div></header><div class="family-items">${content}</div>`;
  }

  function familyTable(title, members, emptyText, group) {
    const rows = members.map((member, index) => `<tr data-cv-family-member="${group}" data-cv-family-index="${index}"${member.changed ? ' class="cv-history-field-changed"' : ''}><td><button type="button" class="cv-history-family-member-name" aria-haspopup="dialog" aria-label="View details for ${escape(member.name || 'family member')}"><span class="cv-history-field-value">${display(member.name)}</span></button></td><td><span class="cv-history-field-value">${display(member.relation)}</span></td></tr>`).join('');
    return `<section class="cv-history-family-section"><h3>${title}</h3><table class="history-detail-table cv-history-family-table"><thead><tr><th scope="col">Name</th><th scope="col">Relation</th></tr></thead><tbody>${rows || `<tr><td colspan="2" class="cv-history-empty-members">${emptyText}</td></tr>`}</tbody></table></section>`;
  }

  function openFamilyMember(row, trigger) {
    const group = trigger.dataset.cvFamilyMember;
    const index = Number(trigger.dataset.cvFamilyIndex);
    if (!['existing', 'deleted'].includes(group) || !Number.isInteger(index) || index < 0) return;
    const member = familyMembers(row)[group][index];
    if (member) window.EmployeeCareerCVFamilyDetails.open(member, trigger.querySelector('button'));
  }

  function historyFormCard(title, fields) {
    return `<section class="cv-history-form-card"><h3 class="cv-history-panel-title">${escape(title)}</h3><dl class="cv-history-fields">${fields}</dl></section>`;
  }

  function historySummary(row, statusMarkup, submittedDate) {
    const reference = row.referenceNo || row.reference || row.docRef || row.id;
    const id = formatEmployeeNumber(row.empNo);
    const name = row.name || row.employeeName;
    return `<section class="cv-history-summary" aria-label="Request summary">
      <header class="cv-history-identity" aria-label="Employee Detail">
        <div class="cv-history-person"><h2>${display(name)}</h2>${id ? `<span aria-label="Employee ID">${escape(id)}</span>` : ''}</div>
        ${statusMarkup}
      </header>
      <section class="cv-history-document" aria-labelledby="cv-history-document-title">
        <h3 id="cv-history-document-title" class="cv-history-panel-title">Document information</h3>
        <dl class="cv-history-document-values">
          <div><dt>Submitted</dt><dd>${display(submittedDate)}</dd></div>
          <div><dt>Reference</dt><dd>${display(reference)}</dd></div>
        </dl>
      </section>
    </section>`;
  }

  function sectionContent(row, key, {approval = false, qualificationLayout, submitted} = {}) {
    if (key === 'family') {
      const groups = approval ? familyMembers(row) : familyHistoryGroups(row);
      const requested = fieldRows(row, 'family', {}, approval ? row.changes : groups.requested, {approval});
      const members = approval
        ? familyTable('Deleted Family Member', groups.deleted, 'No deleted family members', 'deleted') + familyTable('Existing Family Member', groups.existing, 'No family members recorded', 'existing')
        : familyHistoryCards(groups);
      return members + (requested ? `<section class="cv-history-family-section"><h3>Requested Family Changes</h3><dl class="cv-history-fields">${requested}</dl></section>` : '');
    }
    if (key === 'qualification') return qualificationRecords(row, qualificationGroups(row), qualificationLayout, approval);
    if (key === 'contacts') return contactDetails(row, approval);
    if (key === 'personal' && !approval) return historyFormCard('Personal', fieldRows(row, key));
    const fields = fieldRows(row, key, row.profile?.[key], row.changes, {approval});
    let content = `<h3 class="cv-history-panel-title">${sections[key].title}</h3><dl class="cv-history-fields">${fields}</dl>`;
    if (key === 'personal' && approval) {
      const overview = [
        submitted && detailRow('Submit Date', display(submitted), '', 'cv-history-overview-submitdate'),
        detailRow('Employee', employee(row), '', 'cv-history-overview-employee')
      ];
      content += `<section class="cv-history-request-summary"><h3>Request overview</h3><dl class="cv-history-metadata cv-history-fields cv-history-overview">${overview.join('')}</dl></section>`;
    }
    return content;
  }

  function sectionChangeCount(row, key) {
    if (key === 'family') return familyHistoryGroups(row).count;
    if (key === 'qualification') {
      const groups = historyQualificationGroups(row, qualificationGroups(row));
      return groups.existing.reduce((total, {record, changes}, index) =>
        total + qualificationSummary(record, index, changes).changeCount, groups.added.length + groups.deleted.length + groups.unscoped.length);
    }
    return fieldValues(key, row.profile?.[key] || {}, row.changes || [], {}).filter(([, field]) => field?.changed).length;
  }

  const historySectionIcons = {personal: 'fa-user', qualification: 'fa-graduation-cap', payroll: 'fa-coins', contacts: 'fa-phone', family: 'fa-users'};
  const sectionTitle = key => Object.hasOwn(sections, key) ? sections[key].title : undefined;

  function changeSummary(row) {
    let total = 0;
    const affectedSections = [];
    for (const key of Object.keys(sections)) {
      const count = sectionChangeCount(row, key);
      if (count > 0) {
        total += count;
        affectedSections.push(sectionTitle(key));
      }
    }
    return {total, affectedSections};
  }

  function sectionLink(row, key) {
    const count = sectionChangeCount(row, key);
    const caption = count === 0 ? 'No changes' : count === 1 ? '1 change' : `${count} changes`;
    return `<a data-history-link class="cv-history-section-link" href="${escape(HistoryRecordPage.href('cv-section', row.id + '/' + key))}">
      <i class="cv-history-section-icon fa-solid ${historySectionIcons[key]}" aria-hidden="true"></i>
      <span>${sectionTitle(key)}</span><span class="cv-history-section-count${count ? ' has-changes' : ''}">${caption}</span>
      <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
    </a>`;
  }

  function renderSection(row, key) {
    const title = sectionTitle(key);
    if (!title) return '';
    const content = sectionContent(row, key, {qualificationLayout: 'cards'});
    return `<div class="cv-history-detail-scroll"><section class="cv-history-detail-panel" id="cv-panel-${key}" aria-label="${title}">${content}</section></div>`;
  }

  function render(row, statusMarkup, submittedDate, options = {}) {
    if (!options.approval) {
      const links = Object.keys(sections).map(key => sectionLink(row, key)).join('');
      return `<div class="cv-history-detail-scroll">${historySummary(row, statusMarkup, submittedDate)}
        <nav aria-label="CV request sections">${links}</nav>
        <section class="cv-history-form-card cv-history-remarks" aria-labelledby="cv-history-remarks-title">
          <h3 id="cv-history-remarks-title" class="cv-history-panel-title">Approver Remarks</h3>
          ${readOnlyTextbox('Approver Remarks', row.approverRemarks, 3)}
        </section>
      </div>`;
    }
    const steps = Object.entries(sections).map(([key, section], index) => {
      const active = index === 0;
      const attributes = `id="cv-tab-${key}" role="tab" aria-selected="${active}" aria-controls="cv-panel-${key}" tabindex="${active ? '0' : '-1'}" data-cv-tab="${key}"`;
      const label = key === 'contacts' ? 'Contact' : section.title;
      return `<li role="presentation"><button type="button" class="cv-step${active ? ' active' : ''}" ${attributes} aria-label="Step ${index + 1} of 5: ${label}"${active ? ' aria-current="step"' : ''}><span class="cv-step-circle" aria-hidden="true">${index + 1}</span><span class="cv-step-label">${label}</span></button></li>`;
    }).join('');
    const submitted = recordSubmitDate.format(submittedDate);
    const panels = Object.keys(sections).map(key => {
      const content = sectionContent(row, key, {...options, submitted});
      return `<section class="cv-history-detail-panel" id="cv-panel-${key}" role="tabpanel" aria-labelledby="cv-tab-${key}"${key === 'personal' ? '' : ' hidden'}>${content}</section>`;
    }).join('');
    return `<nav class="cv-stepper" aria-label="CV request sections"><ol class="cv-step-track" role="tablist" aria-label="CV details">${steps}</ol></nav><div class="cv-history-detail-scroll">${panels}</div>`;
  }

  function selectTab(body, key, focus = false) {
    if (!Object.hasOwn(sections, key)) return;
    const stepIndex = Object.keys(sections).indexOf(key);
    body.querySelector('.cv-step-track')?.style.setProperty('--cv-step-index', stepIndex);
    body.querySelectorAll('[data-cv-tab]').forEach((tab, index) => {
      const active = tab.dataset.cvTab === key;
      if (tab.matches('.cv-step')) {
        tab.classList.toggle('completed', index < stepIndex);
        if (active) tab.setAttribute('aria-current', 'step');
        else tab.removeAttribute('aria-current');
      }
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      body.querySelector('#cv-panel-' + tab.dataset.cvTab).hidden = !active;
      if (active) {
        if (focus) tab.focus({preventScroll: true});
        tab.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
      }
    });
    body.scrollTop = 0;
    const scroller = body.querySelector('.cv-history-detail-scroll');
    if (scroller) scroller.scrollTop = 0;
  }

  function selectQualificationTab(body, key, focus = false) {
    const tabs = [...body.querySelectorAll('[data-qualification-tab]')];
    const activeTab = tabs.find(tab => tab.dataset.qualificationTab === String(key));
    if (!activeTab) return;
    tabs.forEach(tab => {
      const active = tab === activeTab;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    body.querySelectorAll('[data-qualification-panel]').forEach(panel => {
      panel.hidden = panel.dataset.qualificationPanel !== activeTab.dataset.qualificationTab;
    });
    activeTab.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
    if (focus) activeTab.focus({preventScroll: true});
  }

  function qualificationKeydown(event, body) {
    const tab = event.target.closest('[data-qualification-tab]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[data-qualification-tab]')];
    const index = tabs.indexOf(tab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    selectQualificationTab(body, tabs[next].dataset.qualificationTab, true);
  }

  function toggleQualificationCard(body, key, focus = false) {
    const toggles = [...body.querySelectorAll('[data-qualification-card-toggle]')];
    const target = toggles.find(toggle => toggle.dataset.qualificationCardToggle === String(key));
    if (!target) return;
    const expandTarget = target.getAttribute('aria-expanded') !== 'true';
    toggles.forEach(toggle => {
      const expanded = expandTarget && toggle === target;
      toggle.setAttribute('aria-expanded', String(expanded));
      const panel = body.querySelector(`#${toggle.getAttribute('aria-controls')}`);
      if (panel) panel.hidden = !expanded;
      toggle.closest('.cv-history-qualification-card')?.classList.toggle('is-expanded', expanded);
    });
    if (focus) target.focus({preventScroll: true});
  }

  function keydown(event, body) {
    const tab = event.target.closest('[data-cv-tab]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const keys = Object.keys(sections);
    const index = keys.indexOf(tab.dataset.cvTab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1
      : (index + (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) + keys.length) % keys.length;
    event.preventDefault();
    selectTab(body, keys[next], true);
  }
  window.EmployeeCareerCVHistoryDetails = {render, renderSection, sectionTitle, changeSummary, selectTab, keydown, selectQualificationTab, qualificationKeydown, toggleQualificationCard, openFamilyMember, familyMembers};
})();
