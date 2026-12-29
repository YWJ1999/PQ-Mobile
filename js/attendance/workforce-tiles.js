(() => {
  const report = new URL('../../modules/employee-career/options/team/active-headcount.html', document.currentScript.src);
  const { counts } = window.AttendanceWorkforce;
  const params = new URLSearchParams(location.search);
  const returnTile = history.state?.workforceTile || params.get('returnTile');
  const teamTab = document.getElementById('view-team');
  if (teamTab) {
    report.searchParams.set('from', 'attendance');
    if (returnTile || params.get('scope') === 'team') switchView('team');
  }

  for (const tile of document.querySelectorAll('[data-workforce]')) {
    const key = tile.dataset.workforce;
    tile.querySelector('[data-workforce-count]').textContent = counts[key];
    const share = tile.querySelector('[data-workforce-share]');
    if (share) {
      const percent = (counts.scheduled ? counts[key] * 100 / counts.scheduled : 0).toFixed(1) + '%';
      share.textContent = percent;
      const bar = document.querySelector(`[data-workforce-bar="${key}"]`);
      if (bar) bar.style.width = percent;
    }

    function updateLink() {
      report.searchParams.set('workforce', key);
      report.searchParams.set('theme', document.documentElement.dataset.theme);
      tile.href = report.href;
    }
    updateLink();
    tile.addEventListener('click', () => {
      updateLink();
      history.replaceState({ ...history.state, workforceTile: key }, '');
    });
    if (returnTile === key) {
      tile.focus({ preventScroll: true });
      tile.scrollIntoView({ block: 'center' });
    }
  }
  const scheduled = document.querySelector('[data-workforce-scheduled]');
  if (scheduled) scheduled.textContent = counts.scheduled;
})();
