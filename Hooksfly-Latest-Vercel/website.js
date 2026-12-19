'use strict';

const templateCards = [...document.querySelectorAll('.template-card[data-platform]')];
const templateFilters = [...document.querySelectorAll('[data-filter]')];
const templateCount = document.getElementById('portfolio-count');

templateFilters.forEach(button => {
  button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    if (!['all', 'shopify', 'wordpress'].includes(filter)) return;
    let visibleCount = 0;
    templateCards.forEach(card => {
      const visible = filter === 'all' || card.dataset.platform === filter;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    templateFilters.forEach(item => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    if (templateCount) {
      templateCount.textContent = `${visibleCount} concept template${visibleCount === 1 ? '' : 's'}`;
    }
  });
});
