export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { bg: 'var(--bg)', panel: 'var(--panel)', panel2: 'var(--panel2)', line: 'var(--line)', ink: 'var(--ink)', mute: 'var(--mute)',
      accent: 'var(--accent)', accentSoft: 'var(--accent-soft)', amp: 'var(--amp)', volt: 'var(--volt)', ok: 'var(--ok)', bad: 'var(--bad)' },
    fontFamily: { sans: ['ui-sans-serif','system-ui','-apple-system','Segoe UI','Roboto','Helvetica Neue','Arial','sans-serif'], mono: ['ui-monospace','SFMono-Regular','Menlo','Consolas','monospace'] },
  } },
};
