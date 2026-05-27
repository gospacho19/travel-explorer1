(function () {
  'use strict';

  const input = document.getElementById('compare-add');
  const addBtn = document.getElementById('compare-add-btn');
  const codesField = document.getElementById('compare-codes');
  const datalist = document.getElementById('all-countries');

  if (!input || !addBtn || !codesField || !datalist) return;

  const nameToCode = new Map();
  for (const opt of datalist.options) {
    nameToCode.set(opt.value.toLowerCase(), opt.dataset.code);
  }

  function currentCodes() {
    return codesField.value ? codesField.value.split(',').filter(Boolean) : [];
  }

  function applyCodes(codes) {
    const url = new URL(window.location.href);
    if (codes.length) url.searchParams.set('codes', codes.join(','));
    else url.searchParams.delete('codes');
    window.location.href = url.toString();
  }

  function add() {
    const value = input.value.trim();
    if (!value) return;

    const code = nameToCode.get(value.toLowerCase());
    if (!code) {
      window.TE.showToast(`Couldn't find "${value}". Try the suggestions.`, { variant: 'error' });
      return;
    }

    const codes = currentCodes();
    if (codes.includes(code)) {
      window.TE.showToast('That country is already in your comparison.');
      return;
    }
    if (codes.length >= 4) {
      window.TE.showToast('You can compare up to four countries at a time.', { variant: 'error' });
      return;
    }

    codes.push(code);
    applyCodes(codes);
  }

  addBtn.addEventListener('click', add);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  });

  document.querySelectorAll('.compare-grid__remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.code;
      const codes = currentCodes().filter((c) => c !== code);
      applyCodes(codes);
    });
  });
})();
