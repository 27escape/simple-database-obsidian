// The pager below a view (SPEC §8, DESIGN §8.5): previous and next page buttons and "Page P of N". It sits outside
// any rendered Markdown, so it never breaks a table a template builds.

/** Draw the pager, or nothing for a single page. onPage(p) is called with the page to show. */
function sdbRenderPager(parent, shaped, onPage) {
  if (shaped.pageCount <= 1) return null;
  const bar = parent.createDiv({ cls: 'sdb-pager' });
  const prev = bar.createEl('button', { cls: 'sdb-page-prev', text: '‹', attr: { 'aria-label': 'Previous page', 'data-sdb-focus': 'page:prev' } });
  bar.createSpan({ cls: 'sdb-page-text', text: `Page ${shaped.page} of ${shaped.pageCount}` });
  const next = bar.createEl('button', { cls: 'sdb-page-next', text: '›', attr: { 'aria-label': 'Next page', 'data-sdb-focus': 'page:next' } });
  prev.disabled = shaped.page <= 1;
  next.disabled = shaped.page >= shaped.pageCount;
  prev.addEventListener('click', () => {
    if (shaped.page > 1 && onPage) onPage(shaped.page - 1);
  });
  next.addEventListener('click', () => {
    if (shaped.page < shaped.pageCount && onPage) onPage(shaped.page + 1);
  });
  return bar;
}
