// Types Kannada with the key maps of Wikimedia's jquery.ime (GPL-3.0), kept unchanged in rules/.
const methods = {};
const loaders = {
  'kn-transliteration': () => import('./rules/kn-transliteration.js'),
  'kn-inscript2': () => import('./rules/kn-inscript2.js'),
  'kn-inscript': () => import('./rules/kn-inscript.js'),
  'kn-kgp': () => import('./rules/kn-kgp.js'),
};
globalThis.jQuery = { ime: { register: (m) => { methods[m.id] = m; } } };

/** The text before the caret after one more key, or null when no rule fits. */
export function transliterate(method, input, context, alt) {
  for (const rule of (alt ? method.patterns_x : method.patterns) ?? []) {
    const re = new RegExp(`${rule[0]}$`);
    if (re.test(input) && (rule.length === 2 || new RegExp(`${rule[1]}$`).test(context))) return input.replace(re, rule.at(-1));
  }
  return null;
}

export async function load(id) {
  if (!methods[id]) await loaders[id]();
  return methods[id];
}

/** Turns typing on for a field. Returns a function that turns it off. */
export async function attach(field, id) {
  const method = await load(id);
  let context = '';
  let expected = null;
  const press = (e, key, alt) => {
    const at = field.selectionStart;
    if (expected !== null && (at !== expected.at || field.value !== expected.value)) context = '';
    const before = field.value.slice(0, at);
    const tail = before.slice(-(method.maxKeyLength ?? 1)) + key;
    const out = transliterate(method, tail, context, alt);
    context = (context + key).slice(-(method.contextLength ?? 0) || context.length + 1);
    if (out === null) { expected = null; return; }
    e.preventDefault();
    // Only the part that changed is replaced, so undo still works key by key.
    let same = 0;
    while (same < tail.length - 1 && tail[same] === out[same]) same++;
    field.setRangeText(out.slice(same), at - (tail.length - 1 - same), field.selectionEnd, 'end');
    expected = { at: field.selectionStart, value: field.value };
    field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  };
  const typed = (e) => { if (e.inputType === 'insertText' && e.data?.length === 1 && !e.isComposing) press(e, e.data); else if (e.inputType !== 'insertText') context = ''; };
  const held = (e) => { if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.length === 1 && method.patterns_x) press(e, e.key, true); };
  field.addEventListener('beforeinput', typed);
  field.addEventListener('keydown', held);
  return () => { field.removeEventListener('beforeinput', typed); field.removeEventListener('keydown', held); };
}
