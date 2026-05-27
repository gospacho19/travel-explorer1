(function () {
  'use strict';

  function debounce(fn, wait) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  document.querySelectorAll('.favorite-remove').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.code;
      const item = btn.closest('.favorite-item');
      btn.disabled = true;

      try {
        await window.TE.apiFetch(`/api/favorites/${encodeURIComponent(code)}`, {
          method: 'DELETE',
        });

        item.style.transition = 'opacity 240ms, transform 240ms, max-height 240ms';
        item.style.maxHeight = item.offsetHeight + 'px';
        void item.offsetHeight;
        item.style.opacity = '0';
        item.style.transform = 'translateX(-20px)';
        item.style.maxHeight = '0';
        item.style.marginBottom = '0';

        setTimeout(() => {
          item.remove();
          if (document.querySelectorAll('.favorite-item').length === 0) {
            window.location.reload();
          }
        }, 260);

        window.TE.showToast('Removed from your wishlist');
      } catch (err) {
        btn.disabled = false;
        window.TE.showToast(err.message || 'Could not remove', { variant: 'error' });
      }
    });
  });

  document.querySelectorAll('.favorite-item__note textarea').forEach((textarea) => {
    const status = textarea.parentElement.querySelector('.favorite-item__note-status');

    const save = debounce(async () => {
      const code = textarea.dataset.code;
      const note = textarea.value;
      status.textContent = 'Saving…';
      status.style.opacity = '1';
      try {
        await window.TE.apiFetch(`/api/favorites/${encodeURIComponent(code)}/note`, {
          method: 'PATCH',
          body: { note },
        });
        status.textContent = 'Saved';
        setTimeout(() => { status.style.opacity = '0'; }, 1800);
      } catch (err) {
        status.textContent = 'Could not save';
        status.style.color = 'var(--error)';
      }
    }, 600);

    textarea.addEventListener('input', save);
  });
})();
