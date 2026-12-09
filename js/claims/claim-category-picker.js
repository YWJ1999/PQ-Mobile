const ClaimCategoryPicker = (() => {
  const categories = [
    { id: 'benefit', name: 'Benefit', type: 'Benefit Claim' },
    { id: 'medical', name: 'Medical', type: 'Medical Claim' },
    { id: 'ot', name: 'OT', type: 'OT Claim' },
    { id: 'travel', name: 'Mileage', tabLabel: 'Travel Mileage', type: 'Travel Claim' },
    { id: 'travelRequest', name: 'Travel Request', type: 'Travel Request' },
    { id: 'entertainment', name: 'Entertainment', type: 'Entertainment Claim' },
    { id: 'advance', name: 'Advance', type: 'Advance Claim' },
    { id: 'expense', name: 'Expense', type: 'Expense Claim' }
  ];

  function mount(nav, choose, { items = categories, moreLabel = 'More claim categories' } = {}) {
    const primary = [...nav.querySelectorAll('[data-tab]')];
    const more = nav.querySelector('[aria-haspopup="dialog"]');
    const overlay = document.getElementById(more.getAttribute('aria-controls'));
    const closeButton = overlay.querySelector('.claim-category-close');
    const list = overlay.querySelector('[data-more-categories]');
    const options = [];

    function close() {
      overlay.classList.remove('active');
      more.setAttribute('aria-expanded', 'false');
      more.focus({ preventScroll: true });
      overlay.setAttribute('aria-hidden', 'true');
      overlay.inert = true;
    }

    primary.forEach(button => button.addEventListener('click', () => choose(button.dataset.tab)));
    for (const category of items.filter(item => !primary.some(button => button.dataset.tab === item.id))) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'claim-category-option';
      option.dataset.tab = category.id;
      option.textContent = category.tabLabel || category.name;
      option.addEventListener('click', () => {
        choose(category.id);
        close();
      });
      options.push(option);
      list.append(option);
    }

    more.addEventListener('click', () => {
      overlay.inert = false;
      overlay.setAttribute('aria-hidden', 'false');
      overlay.classList.add('active');
      more.setAttribute('aria-expanded', 'true');
      closeButton.focus({ preventScroll: true });
    });
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Tab') {
        const last = options[options.length - 1] || closeButton;
        if (event.target !== (event.shiftKey ? closeButton : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : closeButton).focus();
      }
    });

    function setActive(key) {
      for (const button of [...primary, ...options]) {
        const selected = button.dataset.tab === key;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
      }
      const selected = options.find(button => button.dataset.tab === key);
      more.classList.toggle('active', Boolean(selected));
      more.setAttribute('aria-label', selected ? moreLabel + ', current category ' + selected.textContent : moreLabel);
    }

    return { setActive };
  }

  return { categories, mount };
})();
