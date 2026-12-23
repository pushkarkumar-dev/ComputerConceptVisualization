/* The header of the portfolio: the Learn menu, and the menu button on a phone. From pushkar1005.github.io/dsa.html. */
const toggle = document.getElementById('navToggle'), links = document.getElementById('navLinks'), learn = document.getElementById('learnDropdown'), trigger = learn.querySelector('.nav-dropdown__trigger');
toggle.addEventListener('click', () => { const open = links.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); toggle.textContent = open ? 'Close' : 'Menu'; });
const set = (open) => { learn.classList.toggle('open', open); trigger.setAttribute('aria-expanded', String(open)); };
trigger.addEventListener('click', (e) => { e.stopPropagation(); set(!learn.classList.contains('open')); });
document.addEventListener('click', () => set(false));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return; if (learn.classList.contains('open')) { set(false); trigger.focus(); e.preventDefault(); } else if (links.classList.contains('open')) { toggle.click(); toggle.focus(); e.preventDefault(); }
});
