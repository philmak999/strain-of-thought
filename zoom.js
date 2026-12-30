// Opens images inside a post in a larger view when clicked.
// The banner, author photo, and related post pictures are left out.
(() => {
  const pics = [...document.querySelectorAll('.body img')].filter(i => !i.closest('.bio, .rel'));
  if (!pics.length || !window.HTMLDialogElement) return;
  const box = document.createElement('dialog');
  box.className = 'zoom';
  box.innerHTML = '<button type="button" class="zx">Close</button><div class="zs"><img alt=""></div><p></p>';
  document.body.append(box);
  const big = box.querySelector('img'), cap = box.querySelector('p');
  box.addEventListener('click', e => { if (e.target !== big && e.target !== cap) box.close(); });
  box.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  pics.forEach(pic => {
    let link = pic.closest('a');
    if (!link) { link = document.createElement('a'); link.href = pic.src; pic.replaceWith(link); link.append(pic); }
    link.classList.add('zl');
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-label', 'Enlarge image: ' + pic.alt);
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      big.src = pic.src; big.alt = pic.alt;
      const title = pic.closest('figure')?.querySelector('figcaption');
      cap.textContent = title ? title.textContent : '';
      box.setAttribute('aria-label', cap.textContent || pic.alt || 'Enlarged image');
      document.documentElement.style.overflow = 'hidden';
      box.showModal();
    });
  });
})();
