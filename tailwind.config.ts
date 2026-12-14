import type { Config } from 'tailwindcss';

export default {
  content: ['./components/**/*.vue', './layouts/**/*.vue', './pages/**/*.vue', './app.vue', './error.vue', './composables/**/*.ts'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f4ef',
        surface: '#ffffff',
        sunken: '#efece5',
        ink: { DEFAULT: '#1c2420', soft: '#46514b', mute: '#5e6963' },
        line: { DEFAULT: '#dcd8cd', strong: '#bdb8aa' },
        brand: { DEFAULT: '#1d6b58', strong: '#155244', soft: '#e1efe9', deep: '#13302a' },
        danger: { DEFAULT: '#b3261e', soft: '#fbe9e7' },
        warn: { DEFAULT: '#8a5a00', soft: '#fbf0d6' },
      },
      fontFamily: {
        sans: ['"Hanken Grotesk Variable"', '"Hanken Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgb(28 36 32 / 0.04), 0 1px 3px rgb(28 36 32 / 0.06)',
        pop: '0 12px 40px rgb(28 36 32 / 0.22)',
      },
    },
  },
  plugins: [],
} satisfies Config;
