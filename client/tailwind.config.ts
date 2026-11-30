import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        table: {
          wood: '#241a12',
          woodLight: '#3a291c',
          mat: '#2c2720',
          matDark: '#1f1b16',
          parchment: '#efe3c8',
          parchmentDark: '#d8c5a0',
          ink: '#241c14',
          inkMuted: '#5b4b38',
          brass: '#d49b38',
          brassDark: '#8b5e1a',
          vaultBlue: '#274c6b',
          vaultYellow: '#e7b53b',
          radGreen: '#46c95b',
          dangerRed: '#b8322a',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        display: ['"Oswald"', 'sans-serif'],
        serif: ['"Roboto Slab"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        cardboard: '0 6px 0 #18130e, 0 12px 24px rgba(0, 0, 0, 0.55)',
        card: '0 4px 0 #8d7b5e, 0 8px 18px rgba(0, 0, 0, 0.5)',
        token: '0 3px 0 #16110c, 0 6px 12px rgba(0, 0, 0, 0.6)',
        tray: 'inset 0 2px 6px rgba(0, 0, 0, 0.7), 0 1px 0 rgba(255, 255, 255, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
