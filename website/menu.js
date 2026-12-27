// The menu on phones: it closes after a click on a link, with Escape, and when the focus leaves it.
const menu = document.querySelector('.menu');
document.querySelector('.bar').addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
