/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{html,tsx,ts,jsx,js}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        th: {
          base: 'rgb(var(--th-base) / <alpha-value>)',
          surface: 'rgb(var(--th-surface) / <alpha-value>)',
          raised: 'rgb(var(--th-raised) / <alpha-value>)',
          overlay: 'rgb(var(--th-overlay) / <alpha-value>)',
          border: 'rgb(var(--th-border) / <alpha-value>)',
          fg: 'rgb(var(--th-fg) / <alpha-value>)',
          'fg-2': 'rgb(var(--th-fg2) / <alpha-value>)',
          'fg-3': 'rgb(var(--th-fg3) / <alpha-value>)',
          'fg-4': 'rgb(var(--th-fg4) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
};
