document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const fromHistory = params.get('source') === 'history';
  const body = document.getElementById('guestApprovalDetailsBody');
  const back = document.getElementById('guestApprovalDetailsBack');
  const parentPage = new URL(fromHistory ? 'history.html' : 'pending-approval.html', location.href);
  parentPage.searchParams.set('theme', getCurrentTheme());
  if (id) parentPage.hash = fromHistory ? HistoryRecordPage.href('guest-visit', id) : PendingApprovalPage.href('details', id);
  back.href = parentPage.href;
  if (fromHistory) back.setAttribute('aria-label', 'Back to Guest Visit history details');

  // Restore the originating record and its scroll position when possible.
  const entries = window.navigation?.entries();
  const previous = entries?.[window.navigation.currentEntry?.index - 1]?.url;
  const from = previous || document.referrer;
  if (from && history.length > 1) {
    const source = new URL(from);
    if (source.origin === parentPage.origin && source.pathname === parentPage.pathname &&
        (!source.hash || source.hash === parentPage.hash)) {
      back.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
      });
    }
  }

  let item;
  try {
    const records = fromHistory ? WorkplaceHistoryStore.list() : WorkplacePendingStore.getPending();
    const record = records.find(row => row.id === id && row.kind === 'guest-visit');
    if (record) item = fromHistory ? WorkplaceHistoryStore.guestSubmission(record) : record;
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
  fields.showCategoryTabs(item);
});
