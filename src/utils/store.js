export const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
export const set = (k, v) => localStorage.setItem(k, JSON.stringify(v))
