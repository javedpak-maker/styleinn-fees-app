/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF8F5',
        ink: '#141619',
        emeraldStudio: '#0F766E',
        amberWarm: '#D97706',
        crimsonCrisp: '#DC2626',
        borderWarm: '#E7E2DA',
        mutedInk: '#5B616A',
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(20, 22, 25, 0.04), 0 4px 16px rgba(20, 22, 25, 0.04)',
        cardHover: '0 4px 20px rgba(20, 22, 25, 0.08)',
      },
    },
  },
  plugins: [],
};
