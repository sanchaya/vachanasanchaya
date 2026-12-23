import { createHash } from 'node:crypto';

export * from './kannada.js';

/** UTC timestamp in the format MySQL and Rails used. */
export const now = (d = new Date()) => d.toISOString().slice(0, 19).replace('T', ' ');
export const istDate = (d = new Date()) => new Date(d.getTime() + 19800000).toISOString().slice(0, 10);

const slugHash = (s) => createHash('md5').update(s).digest('hex').slice(0, 9);
export const vachanaPath = (v) => `/vachanas/${v.id}-${slugHash(`${v.id}-${[...(v.vachana ?? '').slice(0, 102)].slice(0, 51).join('')}`)}`;
export const vachanakaaraPath = (p) => `/vachanakaaras/${p.id}-${slugHash(`${p.id}-${p.name ?? ''}`)}`;
