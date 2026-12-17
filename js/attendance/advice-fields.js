const AttendanceAdviceFields = (() => {
  function display(value, empty = '-') {
    const text = String(value ?? '').trim();
    return text && !/^[-–—]$/.test(text) ? text : empty;
  }

  function minutes(value) {
    const text = display(value, '');
    const duration = /^(\d+):([0-5]\d)$/.exec(text);
    if (duration) return String(Number(duration[1]) * 60 + Number(duration[2]));
    return text.replace(/^(\d+)\s*min(?:ute)?s?$/i, '$1');
  }

  function absent(value) {
    const text = display(value, '');
    if (/^(yes|true|1)$/i.test(text)) return 'Yes';
    if (/^(no|false|0)$/i.test(text)) return 'No';
    return text;
  }

  function reason(value, duration) {
    return display(value, Number(duration) === 0 ? 'Not applicable' : undefined);
  }

  function formValues(record, attendanceDay) {
    // A submitted value takes precedence over the linked day's original value.
    function field(...names) {
      for (const source of [record, attendanceDay]) {
        for (const name of names) {
          const value = display(source?.[name], '');
          if (value) return value;
        }
      }
      return '';
    }
    const values = {
      lateInMinutes: minutes(field('lateInMinutes', 'lateIn')),
      lateReason: field('lateReason', 'lateInReason'),
      earlyOutMinutes: minutes(field('earlyOutMinutes', 'earlyOut')),
      earlyOutReason: field('earlyOutReason'),
      timeOffMinutes: minutes(field('timeOffMinutes', 'timeOff')),
      timeOffReason: field('timeOffReason'),
      absent: absent(field('absent')),
      absentReason: field('absentReason'),
      leaveCode: field('leaveCode'),
      remarks: field('remarks', 'remark'),
      missingClockOut: field('missingClockOut')
    };
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
  }

  function entries(record, attendanceDay) {
    const values = formValues(record, attendanceDay);
    const lateIn = display(values.lateInMinutes);
    const earlyOut = display(values.earlyOutMinutes, values.missingClockOut === 'true' ? 'Clock-out missing' : undefined);
    const timeOff = display(values.timeOffMinutes);
    const absence = display(values.absent);
    return [
      ['Late In Minutes', lateIn],
      ['Late Reason', reason(values.lateReason, lateIn)],
      ['Early Out Minutes', earlyOut],
      ['Early Out Reason', reason(values.earlyOutReason, earlyOut)],
      ['Time Off Minutes', timeOff],
      ['Time Off Reason', reason(values.timeOffReason, timeOff)],
      ['Absent', absence],
      ['Absent Reason', display(values.absentReason, absence === 'No' ? 'Not applicable' : undefined)],
      ['Leave Code', display(values.leaveCode)]
    ];
  }

  function render(body, record, attendanceDay) {
    body.replaceChildren();
    for (const [label, value] of entries(record, attendanceDay)) {
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.className = 'detail-label detail-popout-label';
      heading.textContent = label;
      row.append(heading);
      const cell = row.insertCell();
      cell.className = 'detail-value detail-popout-value';
      cell.textContent = value;
    }
  }

  function renderFormFields(id, fields, picklists = {}) {
    const controls = fields.map(([caption, value, multiline]) => {
      if (caption === 'Absent') {
        const row = document.getElementById('feedbackAbsentRow').content.firstElementChild.cloneNode(true);
        if (row.hasAttribute('data-default-unchecked') || value === 'Yes' || value === 'No') {
          row.querySelector('input').checked = value === 'Yes';
        } else {
          row.querySelector('.change-switch').replaceWith(value || '—');
        }
        return row;
      }
      const picklist = picklists[caption];
      const field = document.createElement(picklist ? 'div' : 'label');
      field.className = 'ot-history-field';
      const label = document.createElement(picklist ? 'label' : 'span');
      label.className = 'ot-history-label';
      label.textContent = caption;
      if (picklist) {
        const select = document.createElement('select');
        select.id = id + '-' + picklist.key;
        select.className = 'ot-history-value';
        select.dataset.historyField = picklist.key;
        label.htmlFor = select.id;
        select.add(new Option('Select ' + caption, ''));
        for (const option of picklist.options) {
          const [code, description] = Array.isArray(option) ? option : [option, option];
          select.add(new Option(description, code));
        }
        field.append(label, select);
        return field;
      }
      const control = document.createElement(multiline ? 'textarea' : 'input');
      if (multiline) control.rows = 3;
      control.className = 'ot-history-value';
      control.readOnly = true;
      control.value = value == null || value === '' ? '—' : value;
      field.append(label, control);
      return field;
    });
    document.getElementById(id).replaceChildren(...controls);
  }

  return { entries, render, renderFormFields, formValues };
})();
