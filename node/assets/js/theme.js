// Runs before the page is drawn, so the chosen colours never flash.
try {
  const t = localStorage.getItem('theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch { /* storage is off */ }
document.documentElement.classList.add('js');
