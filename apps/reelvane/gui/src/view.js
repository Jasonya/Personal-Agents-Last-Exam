(function(root, factory) {
  const view = factory();
  if (typeof module === 'object' && module.exports) module.exports = view;
  else {root.PaleAppViews = root.PaleAppViews || {}; root.PaleAppViews.reelvane = view;}
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  function render(items) {
    return '<section aria-label="reelvane orders">' + items.map(item =>
      '<article data-record-id="' + escape(item.id) + '"><h3>' + escape(item.guest_name || item.id) +
      '</h3><p>' + escape(item.note || '') + '</p></article>').join('') + '</section>';
  }
  return {render};
});
