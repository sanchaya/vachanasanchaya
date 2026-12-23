// Putting the site on the home screen. Loaded by app.js.
let ready; // the browser's own question, kept until someone asks for it
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
// Amazon pays for links on a website; an app has to be approved first. So the installed site links to the store without the tag.
if (app) for (const a of document.querySelectorAll('a[data-store]')) { const u = new URL(a.href); u.searchParams.delete('tag'); a.href = u.href; }
const agent = navigator.userAgent;
const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const inside = /FBAN|FBAV|Instagram|Line\//.test(agent); // browsers inside other apps cannot do it
const macSafari = !apple && /Macintosh.*Version\/(1[7-9]|[2-9]\d).*Safari/.test(agent);
const firefoxPhone = /Android.*Firefox/.test(agent);

export function install({ $, el, t, store, icon }) {
  const item = $('[data-install]');
  if (!item || app || inside) return;

  const step = (name, text) => el('li', {}, icon(name), el('span', {}, text));
  function steps() {
    const list = apple ? [
      step('share', t('ಬ್ರೌಸರ್‌ನ ಹಂಚಿಕೆ ಗುಂಡಿ (Share) ಒತ್ತಿ. ಅದು ಕಾಣದಿದ್ದರೆ ಮೊದಲು ••• ಒತ್ತಿ.', "Press the browser's Share button. If you don't see it, press ••• first.")),
      step('addbox', t('ಪಟ್ಟಿಯಲ್ಲಿ “Add to Home Screen” ಆರಿಸಿ. ಅದಕ್ಕಾಗಿ ಕೆಳಗೆ ಸರಿಸಬೇಕಾಗಬಹುದು.', 'Choose “Add to Home Screen” in the list. You may have to scroll down.')),
      step('check', t('ಮೇಲೆ “Add” ಒತ್ತಿ. ಮುಖಪರದೆಯಲ್ಲಿ ಚಿಹ್ನೆ ಕಾಣುತ್ತದೆ.', 'Press “Add” at the top. The icon appears on your Home Screen.')),
    ] : macSafari ? [
      step('share', t('ಮೇಲಿನ File ಮೆನುವಿನಲ್ಲಿ “Add to Dock” ಆರಿಸಿ.', 'In the File menu, choose “Add to Dock”.')),
      step('check', t('“Add” ಒತ್ತಿ. ಚಿಹ್ನೆ Dock ನಲ್ಲಿ ಕಾಣುತ್ತದೆ.', 'Press “Add”. The icon appears in the Dock.')),
    ] : [
      step('more', t('ಬ್ರೌಸರ್‌ನ ಮೆನು ತೆರೆಯಿರಿ.', "Open the browser's menu.")),
      step('addbox', t('“Install” ಅಥವಾ “Add to Home screen” ಆರಿಸಿ.', 'Choose “Install” or “Add to Home screen”.')),
    ];
    const title = t('ಆ್ಯಪ್ ಆಗಿ ಹಾಕಿಕೊಳ್ಳಿ', 'Install the app');
    const sheet = el('dialog', { class: 'sheet install', 'aria-label': title, onclose() { sheet.remove(); }, onclick(e) { if (e.target === sheet) sheet.close(); } },
      el('h2', {}, title), el('ol', { class: 'steps' }, ...list), el('button', { type: 'button', class: 'button', onclick: () => sheet.close() }, t('ಸರಿ', 'OK')));
    document.body.append(sheet);
    sheet.showModal();
  }
  async function ask() {
    $('.invite')?.remove();
    $('#menu')?.hidePopover?.();
    if (!ready) { steps(); return; }
    const question = ready;
    ready = null; // it can be asked once
    item.hidden = true;
    question.prompt();
    await question.userChoice;
  }
  item.addEventListener('click', ask);

  /** One small invitation in a reader's life, on their third page or later. Only the menu offers it after that. */
  function invite() {
    if (store.get('invited') || (store.get('pages') ?? 0) < 3 || $('dialog[open]')) return;
    store.set('invited', true);
    const close = () => box.remove();
    const box = el('aside', { class: 'invite', 'aria-label': t('ಆ್ಯಪ್ ಆಹ್ವಾನ', 'App invitation') },
      el('img', { src: $('link[rel="apple-touch-icon"]').href, alt: '', width: 44, height: 44 }),
      el('p', {}, el('b', {}, t('ವಚನಗಳನ್ನು ಆ್ಯಪ್ ಆಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ', 'Keep the vachanas as an app')), el('span', {}, t('ಉಳಿಸಿದ ವಚನಗಳನ್ನು ಸಂಪರ್ಕವಿಲ್ಲದೆಯೂ ಓದಿ.', 'Read saved ones without a connection.'))),
      el('button', { type: 'button', class: 'button', onclick: ask }, t('ಹಾಕಿಕೊಳ್ಳಿ', 'Install')),
      el('button', { type: 'button', class: 'round', 'aria-label': t('ಬೇಡ', 'No thanks'), onclick: close }, icon('close')));
    document.body.append(box);
  }
  const offer = () => { item.hidden = false; invite(); };

  store.set('pages', Math.min(99, (store.get('pages') ?? 0) + 1));
  if (apple || macSafari || firefoxPhone) offer();
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ready = e; offer(); });
  addEventListener('appinstalled', () => { item.hidden = true; $('.invite')?.remove(); });
}
