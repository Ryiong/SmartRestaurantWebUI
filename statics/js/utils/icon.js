import { ASSETS } from "./format.js";

const cache = new Map();

export function loadIcon(name) {
    const safe = String(name).replace(/[^\w-]/g, '');
    if (!cache.has(safe)) {
        cache.set(safe, fetch(`${ASSETS}/${safe}.svg`)
            .then(res => (res.ok ? res.text() : ''))
            .catch(() => ''));
    }
    return cache.get(safe);
}