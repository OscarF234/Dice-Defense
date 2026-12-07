const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
export function formatNumber(value, digits = 1) {
    if (!Number.isFinite(value)) return '∞';
    const absolute = Math.abs(value);
    if (absolute < 1000) return Number.isInteger(value) ? String(value) : value.toFixed(digits);
    const tier = Math.floor(Math.log10(absolute) / 3);
    if (tier >= SUFFIXES.length) return value.toExponential(2);
    return `${(value / 1000 ** tier).toFixed(digits).replace(/\.0$/, '')}${SUFFIXES[tier]}`;
}
