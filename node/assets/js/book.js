// A book of the Internet Archive in its own reader, below the header of this site.
// A frame does not say when the other site is down. So the Archive is asked about the book first, and the frame opens only after an answer.
const ANSWER = 15000;
const OPEN = 45000;

export function openBook({ $, el, t }, box) {
  const id = encodeURIComponent(box.dataset.book);
  const place = $('[data-frame]', box);
  const show = (part) => { for (const p of box.querySelectorAll('[data-part]')) p.hidden = p.dataset.part !== part; };

  const wait = $('[data-part="wait"]', box);

  async function open() {
    place.replaceChildren();
    wait.classList.remove('aside');
    show('wait');
    let book;
    try {
      const r = await fetch(`https://archive.org/metadata/${id}/metadata`, { signal: AbortSignal.timeout(ANSWER) });
      if (!r.ok) throw new Error(String(r.status));
      book = (await r.json()).result;
    } catch { show('down'); return; }
    // Only books of the site's list and of the collection it searches, not anything at the Archive.
    if (!book || (!box.hasAttribute('data-listed') && ![book.collection].flat().includes('ServantsOfKnowledge'))) { show('missing'); return; }
    const title = [book.title].flat()[0];
    if (title && !box.hasAttribute('data-listed')) { $('h1', box).textContent = title; document.title = document.title.replace(/^[^|]*/, `${title} `); }
    const frame = el('iframe', { src: `https://archive.org/embed/${id}`, title: `${t('ಪುಸ್ತಕ', 'Book')}: ${title ?? ''}`, allow: 'fullscreen', sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads' });
    const late = setTimeout(() => { place.replaceChildren(); show('down'); }, OPEN);
    frame.addEventListener('load', () => { clearTimeout(late); show(null); }, { once: true });
    // The pages often show before the frame says that it is ready, so the message soon makes way for them.
    setTimeout(() => wait.classList.add('aside'), 4000);
    place.append(frame);
  }

  $('[data-again]', box).addEventListener('click', open);
  const full = $('[data-full]', box);
  if (place.requestFullscreen) { full.hidden = false; full.addEventListener('click', () => place.requestFullscreen()); }
  open();
}
