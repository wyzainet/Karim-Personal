// iPhones that stopped at iOS 15 (6s, 7, the first SE) are still in the family. Without these two they could not even join.
if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout) AbortSignal.timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal }
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(this: unknown[], i: number) { return this[i < 0 ? this.length + i : i] }, writable: true, configurable: true })
export {}
