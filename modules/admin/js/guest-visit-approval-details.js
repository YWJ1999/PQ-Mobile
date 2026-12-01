document.addEventListener('DOMContentLoaded', () => {
  const id = new URLSearchParams(location.search).get('id');
  const body = document.getElementById('guestApprovalDetailsBody');
  const back = document.getElementById('guestApprovalDetailsBack');
  const approval = new URL(back.href);
  if (id) approval.hash = PendingApprovalPage.href('details', id);
  back.href = approval.href;

  // Return to the existing review when this page was opened from an approval.
  const entries = window.navigation?.entries();
  const previous = entries?.[window.navigation.currentEntry?.index - 1]?.url;
  const from = previous || document.referrer;
  if (from && history.length > 1) {
    const source = new URL(from);
    if (source.origin === approval.origin && source.pathname === approval.pathname &&
        (!source.hash || source.hash === approval.hash)) {
      back.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
      });
    }
  }

  let item;
  try {
    item = WorkplacePendingStore.getPending().find(record => record.id === id && record.kind === 'guest-visit');
  } catch {
    body.textContent = 'Unable to load Guest Visit Details.';
    return;
  }
  if (!item) {
    body.textContent = 'This guest visit request is no longer available.';
    return;
  }
  const fields = document.createElement('guest-visit-fields');
  body.append(fields);
  fields.showApprovalDetails(item);
});
