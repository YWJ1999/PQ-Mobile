const AttendanceAdvicePicklist = (() => {
  const dialog = document.getElementById('advicePicklist');
  const title = dialog.querySelector('h2');
  const list = dialog.querySelector('.history-options-list');
  let activeSelect;

  function positionSheet() {
    if (!dialog.open) return;
    const bounds = activeSelect.closest('.approval-record-layout').getBoundingClientRect();
    Object.assign(dialog.style, {
      left: bounds.left + 'px', top: bounds.top + 'px',
      width: bounds.width + 'px', height: bounds.height + 'px'
    });
  }

  function open(select, button, label) {
    activeSelect = select;
    title.textContent = label.textContent;
    list.replaceChildren();
    for (const option of select.options) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'history-options-action';
      choice.textContent = option.text;
      choice.disabled = option.disabled;
      choice.setAttribute('aria-pressed', String(option.selected));
      choice.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        button.firstElementChild.textContent = select.selectedOptions[0].text;
        dialog.close();
      });
      list.append(choice);
    }
    dialog.showModal();
    positionSheet();
    list.querySelector('[aria-pressed="true"]:enabled')?.focus({ preventScroll: true });
  }

  function refresh(form) {
    if (dialog.open) dialog.close();
    for (const select of form.querySelectorAll('select[data-history-field]')) {
      const buttonId = select.id + 'Pick';
      let button = document.getElementById(buttonId);
      if (!button) {
        const label = select.labels[0];
        button = document.createElement('button');
        button.id = buttonId;
        button.type = 'button';
        button.className = 'ot-history-value advice-picklist-trigger';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', dialog.id);
        const value = document.createElement('span');
        value.id = select.id + 'Value';
        button.append(value);
        label.id ||= select.id + 'Label';
        label.htmlFor = buttonId;
        button.setAttribute('aria-labelledby', label.id + ' ' + value.id);
        button.addEventListener('click', () => open(select, button, label));
        select.after(button);
        select.hidden = true;
      }
      button.firstElementChild.textContent = select.selectedOptions[0]?.text || '—';
      button.disabled = select.disabled;
    }
  }

  dialog.querySelector('.history-options-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
  window.addEventListener('resize', positionSheet);
  window.addEventListener('scroll', positionSheet);
  return { refresh };
})();
