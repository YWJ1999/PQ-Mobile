function createNewsFeedbackFiles(form) {
  const picker = form.querySelector('#newsFeedbackFiles');
  const camera = form.querySelector('#newsFeedbackCamera');
  const list = form.querySelector('#newsFeedbackAttachments');
  const attachments = new Map();

  function add(file) {
    const row = document.createElement('li');
    row.className = 'news-feedback-file';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.textContent = file.name;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove ' + file.name);
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-xmark';
    icon.setAttribute('aria-hidden', 'true');
    remove.append(icon);
    remove.addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      URL.revokeObjectURL(link.href);
      attachments.delete(row);
      row.remove();
      (next?.querySelector('button') || picker).focus();
    });

    row.append(link, remove);
    list.append(row);
    attachments.set(row, file);
  }

  for (const input of [picker, camera]) {
    input.addEventListener('change', () => {
      Array.from(input.files).forEach(add);
      input.value = '';
    });
  }

  function clear() {
    for (const link of list.querySelectorAll('a')) URL.revokeObjectURL(link.href);
    attachments.clear();
    list.replaceChildren();
  }

  return {
    clear,
    reset(files = []) {
      clear();
      files.forEach(add);
    },
    values: () => Array.from(attachments.values())
  };
}
