(function () {
  'use strict';

  const btn = document.querySelector('.favorite-btn');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const code = btn.dataset.code;
    const wasFavorited = btn.dataset.favorited === 'true';

    function setState(favorited) {
      btn.dataset.favorited = String(favorited);
      btn.setAttribute('aria-pressed', String(favorited));
    }

    btn.disabled = true;
    setState(!wasFavorited);

    try {
      if (wasFavorited) {
        await window.TE.apiFetch(`/api/favorites/${encodeURIComponent(code)}`, {
          method: 'DELETE',
        });
        window.TE.showToast('Removed from your wishlist');
      } else {
        await window.TE.apiFetch('/api/favorites', {
          method: 'POST',
          body: { code },
        });
        window.TE.showToast('Saved to your wishlist');
      }
    } catch (err) {
      setState(wasFavorited);
      window.TE.showToast(err.message || 'Something went wrong', { variant: 'error' });
    } finally {
      btn.disabled = false;
    }
  });
})();
