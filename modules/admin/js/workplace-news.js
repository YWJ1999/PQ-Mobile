/* Reference announcements for the frontend preview. No server delivery is implied. */
(() => {
  'use strict';
  const records = [
    {
      id: 'covid-wfh',
      title: 'COVID-19: Stay Home & Work From Home',
      excerpt: 'Dear All, it is a tough time, but as a team we can make this happen.',
      paragraphs: [
        'Dear All,',
        'It is a tough time we are going through, but as a team we can make this happen! Let us do our best to ensure we all help each other and survive this crucial period together.',
        'Attached is a memo of our new working procedures.',
        'All the best, stay home and stay safe.',
        'Management.'
      ],
      acknowledgedAt: '2024-06-06T16:53:00+08:00',
      attachments: [{ name: 'lighthouse-clip-art-png.png', type: 'Image attachment' }]
    },
    {
      id: 'hari-raya-cmco',
      title: 'Hari Raya during CMCO',
      excerpt: 'Dear All, In light to COVID-19, CMCO has extended till 9 June 2020.',
      paragraphs: ['Dear All,', 'In light to COVID-19, CMCO has extended till 9 June 2020.'],
      partial: true
    },
    { id: 'lockdown-3', title: 'LOCKDOWN 3.0', excerpt: 'Lockdown 3.0 is coming this weekend', paragraphs: ['Lockdown 3.0 is coming this weekend'] },
    { id: 'return-to-work', title: 'COME BACK TO WORK', excerpt: 'PLEASE COME BACK TO WORK', paragraphs: ['PLEASE COME BACK TO WORK'] },
    { id: 'test-video', title: 'test video', excerpt: 'test', paragraphs: ['test'], video: true }
  ];
  const allRecords = [...records, ...COMPANY_NEWS];
  const params = new URLSearchParams(location.search);
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const theme = () => document.documentElement.dataset.theme || 'dark';
  const readState = () => readWorkplaceNewsState(allRecords);

  function saveState(id, changes) {
    const state = readState();
    state[id] = { ...state[id], ...changes };
    localStorage.setItem(WORKPLACE_NEWS_STATE_KEY, JSON.stringify(state));
  }

  function renderList() {
    const query = $('newsSearch').value.trim();
    const needle = query.toLowerCase();
    const matching = records.filter(record => (record.title + ' ' + record.excerpt).toLowerCase().includes(needle));
    const state = readState();
    $('newsResultCount').textContent = query ? `${matching.length} ${matching.length === 1 ? 'result' : 'results'}` : '';
    $('newsEmpty').hidden = matching.length > 0;
    $('newsEmpty').querySelector('p').textContent = query ? 'Try another title or keyword.' : 'There are no announcements to display.';
    let lead = '';
    const rows = [];
    matching.forEach((record, index) => {
      const url = new URL('news-detail.html', location.href);
      url.searchParams.set('id', record.id);
      url.searchParams.set('theme', theme());
      if (query) url.searchParams.set('q', query);
      const attrs = `data-news-id="${escape(record.id)}" href="${escape(url.href)}"`;
      const read = state[record.id]?.read || record.acknowledgedAt;
      const status = read
        ? '<span class="news-read-state"><i class="fa-solid fa-check" aria-hidden="true"></i>Read</span>'
        : '<span class="news-read-state is-unread"><i class="fa-solid fa-circle" aria-hidden="true"></i>Unread</span>';
      if (!query && index === 0) {
        const count = record.attachments?.length || 0;
        const media = count ? `<span class="news-lead-media"><i class="fa-solid fa-paperclip" aria-hidden="true"></i>${count} ${count === 1 ? 'file' : 'files'}</span>` : '';
        lead = `<section class="news-lead" aria-labelledby="newsLatestTitle">
          <div class="news-lead-heading"><h2 id="newsLatestTitle">Latest news</h2>${status}</div>
          <a class="news-lead-link" ${attrs}><h3>${escape(record.title)}</h3><p>${escape(record.excerpt)}</p>${media}
            <span class="news-read-link">Read announcement <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
          </a></section>`;
      } else {
        rows.push(`<li><a class="news-update-row" ${attrs}>
          <i class="fa-regular ${record.video ? 'fa-circle-play' : 'fa-newspaper'}" aria-hidden="true"></i>
          <div class="news-update-copy"><h3>${escape(record.title)}</h3><p>${escape(record.excerpt)}</p>${status}</div>
          <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a></li>`);
      }
    });
    $('newsList').innerHTML = lead + (rows.length ? `<section class="news-updates" aria-labelledby="newsUpdatesTitle"><h2 id="newsUpdatesTitle">${query ? 'Search results' : 'More updates'}</h2><ul>${rows.join('')}</ul></section>` : '');
  }

  function initList() {
    const panel = $('newsSearchPanel'), input = $('newsSearch');
    function updateQuery() {
      const url = new URL(location.href);
      if (input.value.trim()) url.searchParams.set('q', input.value.trim());
      else url.searchParams.delete('q');
      history.replaceState(history.state, '', url);
      renderList();
    }
    input.value = params.get('q') || '';
    panel.hidden = !input.value;
    input.addEventListener('input', updateQuery);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      input.value = '';
      updateQuery();
      panel.hidden = true;
      document.querySelector('[data-admin-back]').focus();
    });
    renderList();
  }

  const record = allRecords.find(row => row.id === params.get('id'));
  const feedbackUpdates = record && window.BroadcastChannel ? new BroadcastChannel('workplace-news-feedback') : null;
  let storedFeedback;

  function newsPageUrl(page) {
    const url = new URL(page, location.href);
    url.search = location.search;
    url.searchParams.set('theme', theme());
    return url;
  }

  function renderDetailState() {
    const row = readState()[record.id] || {};
    const acknowledgedAt = row.acknowledgedAt || record.acknowledgedAt;
    $('newsAckStatus').textContent = acknowledgedAt ? 'Acknowledged' : 'Acknowledgement required';
    $('newsActionHint').textContent = acknowledgedAt ? 'Acknowledged' : 'Required';
    $('newsDetailActions').hidden = Boolean(acknowledgedAt);
    const feedback = storedFeedback?.feedback ?? row.feedback ?? '';
    const hasFeedback = Boolean(feedback);
    $('newsFeedbackStatus').textContent = hasFeedback ? 'Saved' : 'Required';
    $('newsFeedbackPrompt').hidden = hasFeedback;
    $('newsSavedFeedback').hidden = !hasFeedback;
    $('newsSavedFeedbackText').textContent = feedback;
    $('newsFeedbackTrigger').textContent = hasFeedback ? 'Edit feedback' : 'Write feedback';
  }

  function updateBackLinks() {
    $('newsFeedbackTrigger').href = newsPageUrl('news-feedback.html').href;
    const via = params.get('via');
    const legacy = params.get('from') === 'legacy';
    let path = 'news.html', label = 'Back to News';
    if (via === 'home') {
      path = '../../../' + (legacy ? 'light.html' : APP_ROUTES.home());
      label = 'Back to Home';
    } else if (via === 'legacy-drawer') {
      path = '../../../light.html?updates=open';
      label = 'Back to Company Updates';
    } else if (via === 'updates') {
      path = '../../../company-updates.html';
      label = 'Back to Company Updates';
    }
    const url = new URL(path, location.href);
    url.searchParams.set('theme', theme());
    if (path === 'news.html' && params.get('q')) url.searchParams.set('q', params.get('q'));
    if (via === 'updates') {
      if (legacy) url.searchParams.set('from', 'legacy');
      if (params.has('type')) url.searchParams.set('type', params.get('type'));
    }
    $('newsDetailBack').href = url.href;
    $('newsDetailBack').setAttribute('aria-label', label);
    const returnLink = document.querySelector('[data-news-list-link]');
    returnLink.href = url.href;
    returnLink.textContent = label;
  }

  function initDetail() {
    updateBackLinks();
    if (!record) { $('newsUnavailable').hidden = false; return; }
    if (!record.acknowledgedAt && !readState()[record.id]?.read) {
      try { saveState(record.id, { read: true }); } catch { /* Reading is available when storage is disabled. */ }
    }
    document.title = `PeopleHCM - ${record.title}`;
    $('newsArticle').hidden = false;
    $('newsArticleTitle').textContent = record.title;
    $('newsDate').textContent = record.date || 'Management';
    $('newsArticleBody').replaceChildren(...record.paragraphs.map(text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }));
    if (record.partial) {
      const note = document.createElement('p');
      note.className = 'news-reference-note';
      note.textContent = 'Only the excerpt shown in the reference is available.';
      $('newsArticleBody').append(note);
    }
    if (record.attachments?.length) {
      $('newsAttachmentSection').hidden = false;
      $('newsAttachments').innerHTML = record.attachments.map(file => {
        const copy = `<span class="news-file-icon"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></span><span class="news-file-copy"><strong>${escape(file.name)}</strong><small>${escape(file.type)} · ${file.href ? 'Download' : 'File unavailable'}</small></span>`;
        return file.href
          ? `<a class="news-attachment" href="${escape(file.href)}" download>${copy}<i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>`
          : `<div class="news-attachment">${copy}</div>`;
      }).join('');
    }
    if (record.video) {
      $('newsMedia').hidden = false;
      $('newsMedia').innerHTML = '<div class="news-media-unavailable"><i class="fa-solid fa-video" aria-hidden="true"></i><strong>Video unavailable</strong><span>The original video file has not been provided.</span></div>';
    }
    renderDetailState();
    $('newsAcknowledge').addEventListener('click', () => {
      try {
        const current = readState()[record.id];
        if (!current?.acknowledgedAt && !record.acknowledgedAt) saveState(record.id, { acknowledgedAt: new Date().toISOString() });
        $('newsStorageError').hidden = true;
        renderDetailState();
        $('newsFeedbackTrigger').focus();
      } catch {
        $('newsStorageError').hidden = false;
        $('newsStorageError').textContent = 'Acknowledgement could not be saved. Please allow browser storage and try again.';
      }
    });

    async function loadFeedback() {
      try {
        storedFeedback = await NewsFeedbackStore.get(record.id);
        renderDetailState();
      } catch {
        showFeedbackLoadError();
      }
    }
    loadFeedback();
    feedbackUpdates?.addEventListener('message', event => {
      if (event.data === record.id) loadFeedback();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) loadFeedback();
    });
  }

  function showFeedbackLoadError() {
    $('newsStorageError').textContent = 'Saved feedback could not be loaded. Please allow browser storage and try again.';
    $('newsStorageError').hidden = false;
  }

  function updateFeedbackBackLink() {
    const back = $('newsFeedbackBack');
    if (!record) {
      const url = new URL('news.html', location.href);
      url.searchParams.set('theme', theme());
      back.href = url.href;
      back.setAttribute('aria-label', 'Back to News');
      $('newsUnavailable').querySelector('a').href = url.href;
      return;
    }
    const url = newsPageUrl('news-detail.html');
    url.hash = 'newsFeedbackCardTitle';
    back.href = url.href;
    $('newsFeedbackCancel').href = url.href;
    back.setAttribute('aria-label', 'Back to News details');
  }

  async function initFeedbackPage() {
    updateFeedbackBackLink();
    if (!record) { $('newsUnavailable').hidden = false; return; }
    const form = $('newsFeedbackForm');
    const field = $('newsFeedbackText');
    const files = createNewsFeedbackFiles(form);
    const detailNames = ['title', 'date1', 'date2', 'reference1', 'reference2', 'remarks'];
    const updateCount = () => { $('newsFeedbackCount').textContent = `${field.value.length} / 1,000`; };
    $('newsFeedbackArticleTitle').textContent = record.title;
    try {
      const entry = await NewsFeedbackStore.get(record.id);
      for (const name of detailNames) form.elements.namedItem(name).value = entry?.[name] ?? '';
      field.value = entry?.feedback ?? readState()[record.id]?.feedback ?? '';
      files.reset(entry?.attachments ?? []);
      updateCount();
      form.hidden = false;
    } catch {
      showFeedbackLoadError();
      return;
    }

    field.addEventListener('input', () => { field.setCustomValidity(''); updateCount(); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.inert) return;
      const feedback = field.value.trim();
      if (!feedback || feedback.length > 1000) {
        field.setCustomValidity(!feedback ? 'Please enter your feedback.' : 'Please keep feedback within 1,000 characters.');
        field.reportValidity();
        return;
      }
      const entry = { feedback, attachments: files.values() };
      for (const name of detailNames) entry[name] = form.elements.namedItem(name).value;
      form.inert = true;
      try {
        await NewsFeedbackStore.save(record.id, entry);
        feedbackUpdates?.postMessage(record.id);
        location.replace($('newsFeedbackBack').href);
      } catch (error) {
        $('newsFeedbackError').hidden = false;
        $('newsFeedbackError').textContent = error.name === 'QuotaExceededError'
          ? 'Device storage is full. Remove an attachment or free up space and try again.'
          : 'Feedback could not be saved. Please allow browser storage and try again.';
        form.inert = false;
      }
    });
  }

  if ($('newsList')) {
    initList();
  } else if ($('newsArticle')) initDetail();
  else if ($('newsFeedbackForm')) initFeedbackPage();

  function refresh() {
    if ($('newsList')) renderList();
    else if ($('newsArticle')) { updateBackLinks(); if (record) renderDetailState(); }
    else if ($('newsFeedbackForm')) updateFeedbackBackLink();
  }
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('popstate', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', event => { if (event.key === WORKPLACE_NEWS_STATE_KEY || event.key === null) refresh(); });
})();
