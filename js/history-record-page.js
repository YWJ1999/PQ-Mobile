/* History records use the same full-page layout as approvals. The list stays mounted for Back. */
const HistoryRecordPage = (() => {
  let render, onLeave, page, currentHash, opener, listTitle;
  let goingBack = false;
  let listening = false;
  let sheet, sheetTrigger, workflowPage, workflowScript;
  const workflowUrl = new URL('workflow-view.js', document.currentScript.src).href;
  const linkOptions = new WeakMap();

  function menuIcon() {
    const icon = document.createElement('span');
    icon.className = 'history-options-icon';
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function menuButton(config) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'history-options-button';
    button.setAttribute('aria-label', 'Request options');
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(menuIcon());
    button.addEventListener('click', event => {
      event.stopPropagation();
      options({ ...config, trigger: button });
    });
    return button;
  }

  function bindOptions(link, config) {
    link.setAttribute('aria-haspopup', 'dialog');
    linkOptions.set(link, config);
  }

  function closeOptions() {
    if (!sheet) return;
    const phone = sheet.parentElement;
    sheet.remove();
    sheet = null;
    for (const sibling of phone.querySelectorAll(':scope > [data-history-options-inert]')) {
      sibling.inert = false;
      delete sibling.dataset.historyOptionsInert;
    }
    sheetTrigger?.focus({ preventScroll: true });
    sheetTrigger = null;
  }

  function options(config) {
    closeOptions();
    listen();
    const trigger = config.trigger || document.activeElement;
    const phone = trigger?.closest('.phone-container') || document.querySelector('.phone-container');
    const overlay = document.createElement('div');
    overlay.className = 'history-options-overlay';
    overlay.innerHTML = `<section class="history-options-panel" role="dialog" aria-modal="true" aria-labelledby="historyOptionsTitle">
      <div class="history-options-handle" aria-hidden="true"></div>
      <header><h2 id="historyOptionsTitle">Request Options</h2><button type="button" class="history-options-close" aria-label="Close request options">×</button></header>
      <div class="history-options-list"></div>
    </section>`;
    const close = overlay.querySelector('.history-options-close');
    close.onclick = closeOptions;
    overlay.addEventListener('click', event => { if (event.target === overlay) closeOptions(); });
    function action(label, icon, callback) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-options-action';
      const glyph = document.createElement('i');
      glyph.className = 'fa-solid ' + icon;
      glyph.setAttribute('aria-hidden', 'true');
      button.append(glyph, label);
      button.onclick = () => { closeOptions(); callback(trigger); };
      overlay.querySelector('.history-options-list').append(button);
    }
    action('View Details', 'fa-eye', config.details);
    if (config.workflow) action('View Workflow', 'fa-diagram-project', () => {
      const model = typeof config.workflow === 'function' ? config.workflow() : config.workflow;
      opener = trigger;
      history.pushState({ historyWorkflow: model, historyRecordReturn: true }, '', '#history-workflow');
      sync();
    });
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeOptions(); }
      if (event.key !== 'Tab') return;
      const last = overlay.querySelector('.history-options-list').lastElementChild;
      if (event.target !== (event.shiftKey ? close : last)) return;
      event.preventDefault();
      (event.shiftKey ? last : close).focus();
    });
    for (const sibling of phone.children) {
      if (sibling.inert) continue;
      sibling.inert = true;
      sibling.dataset.historyOptionsInert = '';
    }
    sheet = overlay;
    sheetTrigger = trigger;
    phone.append(overlay);
    close.focus({ preventScroll: true });
  }

  function workflowModel(model) {
    if (typeof model === 'string') model = { history: model };
    const { status = '', submittedAt, actionDate, actor } = model;
    const draft = /draft|not submitted/i.test(status);
    const approved = /^(approved|completed?)$/i.test(status);
    const pending = /^(submitted|resubmitted|pending(?: .*approval)?|awaiting approval|final approval|next approval)$/i.test(status);
    const levels = workflowRecordedLevels(model) || [{
      label: model.reviewLabel || 'Approval review',
      status: draft ? 'upcoming' : approved ? 'complete' : pending ? 'active' : status,
      approvers: workflowAssignedApprovers(model)
    }];
    const submitted = model.submitted ?? (!draft && Boolean(submittedAt || approved || pending));
    const events = Array.isArray(model.events) ? [...model.events] : [];
    if (!events.length) {
      if (submitted) events.push({ action: 'Submitted', actor, date: submittedAt });
      if (!submitted || !pending) events.push({
        action: status || 'Request recorded', date: actionDate,
        actor: draft ? actor : model.actionBy || (approved ? model.approvedBy : '')
      });
    }
    const label = /^(submitted|pending(?: approval)?)$/i.test(status) ? 'Awaiting Approval' : status;
    return { ...model, status: label, submitted, levels, events, history: workflowHistoryResponse(model) };
  }

  function showWorkflow(model) {
    if (!workflowPage) {
      workflowPage = document.createElement('main');
      workflowPage.className = 'approval-record-page history-workflow-page';
      workflowPage.dataset.historyPage = '';
      workflowPage.setAttribute('aria-labelledby', 'historyWorkflowTitle');
      workflowPage.innerHTML = `<div class="approval-record-layout">
        <header class="approval-page-header"><phone-status-bar time="9:41"></phone-status-bar>
          <div class="approval-page-heading"><button type="button" data-history-back aria-label="Back to history"></button>
          <h1 id="historyWorkflowTitle" tabindex="-1">Approval Workflow</h1></div></header>
        <div class="approval-workflow-content history-record-content"></div>
        <footer class="workflow-view-footer"><button type="button" data-history-back>Close Workflow</button></footer>
      </div>`;
      document.querySelector('.phone-container').append(workflowPage);
    }
    const body = workflowPage.querySelector('.history-record-content');
    const data = workflowModel(model);
    if (window.PQWorkflow) window.PQWorkflow.render(body, data);
    else {
      body.textContent = 'Loading workflow…';
      if (!workflowScript) {
        workflowScript = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.onload = resolve;
          script.onerror = () => { script.remove(); workflowScript = null; reject(); };
          script.src = workflowUrl;
          document.head.append(script);
        });
      }
      workflowScript.then(() => {
        if (page === workflowPage && history.state?.historyWorkflow) {
          window.PQWorkflow.render(body, workflowModel(history.state.historyWorkflow));
        }
      }, () => { body.textContent = 'Unable to load this workflow.'; });
    }
    return workflowPage;
  }

  function href(kind, id) {
    return '#history/' + encodeURIComponent(kind) + '/' + encodeURIComponent(id);
  }

  function leave(restoreFocus) {
    if (!page) return;
    const phone = page.closest('.phone-container');
    page.hidden = true;
    phone.classList.remove('showing-history-record');
    document.title = listTitle;
    if (page !== workflowPage) onLeave?.();
    page = null;
    if (restoreFocus) {
      const link = [...phone.querySelectorAll('[data-history-link]')].find(node =>
        node.getAttribute('href') === currentHash && node.getClientRects().length);
      const target = opener?.isConnected && opener.getClientRects().length ? opener : link;
      (target || phone.querySelector('main:not([hidden]) button, header a[href]'))?.focus({ preventScroll: true });
    }
    currentHash = null;
  }

  function sync() {
    goingBack = false;
    closeOptions();
    const hash = location.hash;
    if (page && hash === currentHash) return;
    const match = /^#history\/([^/]+)\/(.+)$/.exec(hash);
    const workflow = hash === '#history-workflow' && history.state?.historyWorkflow;
    if (!match && !workflow) { leave(true); return; }
    let kind, id;
    if (match) {
      try { kind = decodeURIComponent(match[1]); id = decodeURIComponent(match[2]); } catch { /* Invalid URL. */ }
    }
    leave(false);
    const next = workflow ? showWorkflow(workflow) : kind && id && render?.(kind, id);
    if (!next) {
      history.replaceState(null, '', location.href.split('#')[0]);
      return;
    }
    listTitle = document.title;
    page = next;
    currentHash = hash;
    page.closest('.phone-container').classList.add('showing-history-record');
    page.hidden = false;
    const heading = page.querySelector('.approval-page-heading h1');
    document.title = 'PeopleHCM - ' + heading.textContent;
    page.querySelector('.history-record-content').scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  function open(kind, id, trigger = document.activeElement) {
    const hash = href(kind, id);
    if (page && hash === currentHash) return;
    opener = trigger;
    history.pushState({ ...history.state, historyRecordReturn: true }, '', hash);
    sync();
  }

  function back() {
    if (!page || goingBack) return;
    if (history.state?.historyRecordReturn) {
      goingBack = true;
      history.back();
    } else {
      history.replaceState(null, '', page.dataset.historyParent || location.href.split('#')[0]);
      sync();
    }
  }

  function replace(kind, id) {
    if (!page) return;
    history.replaceState(history.state, '', href(kind, id));
    sync();
  }

  function listen() {
    if (listening) return;
    listening = true;
    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target.closest('[data-history-back]')) { event.preventDefault(); back(); return; }
      const link = event.target.closest('a[data-history-link]');
      if (!link) return;
      event.preventDefault();
      const [, kind, id] = link.hash.split('/');
      const details = (trigger = link) => open(decodeURIComponent(kind), decodeURIComponent(id), trigger);
      const config = linkOptions.get(link);
      if (config) options({ details, ...config, trigger: link });
      else details();
    });
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
  }

  function register(renderRecord, leaveRecord) {
    render = renderRecord;
    onLeave = leaveRecord;
    listen();
    sync();
  }

  return { href, open, replace, back, register, options, bindOptions, menuButton, menuIcon, get active() { return Boolean(page); } };
})();
