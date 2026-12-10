// Theme-aware color: the RGB channels live in src/index.css under :root and .dark.
const themed = name => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary: evergreen in light, the logo lime in dark.
        finora: {
          50: themed('finora-50'),
          100: themed('finora-100'),
          200: themed('finora-200'),
          300: themed('finora-300'),
          400: themed('finora-400'),
          500: themed('finora-500'),
          600: themed('finora-600'),
          700: themed('finora-700'),
          800: themed('finora-800'),
          900: themed('finora-900'),
          950: themed('finora-950'),
        },
        'on-brand': themed('on-brand'),
        lime: { DEFAULT: '#92df4f' },
        sidebar: {
          bg: themed('sidebar-bg'),
          text: themed('sidebar-text'),
          active: themed('sidebar-active'),
          border: themed('sidebar-border'),
        },
        // Neutrals with a slight green cast; 400 and 500 stay readable in both themes.
        slate: {
          50: '#f5f7f5',
          100: '#edf1ee',
          200: '#dfe6e1',
          300: '#c5d0c9',
          400: themed('slate-400'),
          500: themed('slate-500'),
          600: '#45524b',
          700: '#33403a',
          800: '#1f2a25',
          900: '#14201b',
          950: '#0b1511',
        },
        rose: {
          50: '#fdf3f2',
          100: '#fbe9e7',
          200: '#f0c4c0',
          300: '#ffb3aa',
          400: '#ff9a8f',
          500: '#c23b33',
          600: '#b9322b',
          700: '#a32a24',
          800: '#7f211c',
          900: '#5c1a16',
          950: '#3a120f',
        },
        emerald: {
          50: '#eff8f3',
          100: '#e0f3e8',
          200: '#b5dfc7',
          300: '#7fe0b0',
          400: '#4ed391',
          500: '#1f9d64',
          600: '#0f7a4b',
          700: '#0c6a41',
          800: '#0a5534',
          900: '#0a4029',
          950: '#082a1c',
        },
        amber: {
          50: '#fdf7e8',
          100: '#fdf2d9',
          200: '#f5deab',
          300: '#f7d08a',
          400: '#f5c469',
          500: '#f2b23e',
          600: '#946000',
          700: '#7d4e00',
          800: '#653f00',
          900: '#4a2f00',
          950: '#2e1d00',
        },
        chart: {
          1: 'var(--chart-1)',
          2: 'var(--chart-2)',
          3: 'var(--chart-3)',
          4: 'var(--chart-4)',
          5: 'var(--chart-5)',
        },
        income: '#0f7a4b',
        expense: '#b4372f',
        dark: {
          bg: '#0f1613',
          card: '#161f1b',
          cardSecondary: '#1f2a25',
          border: '#2b3832',
        }
      },
      fontFamily: {
        sans: ['Onest', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        xs: ['13px', '18px'],
      },
      // Onest is loaded at 400-700; emphasis stays calm.
      fontWeight: {
        semibold: '500',
        bold: '600',
        extrabold: '600',
        black: '600',
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgb(11 44 32 / 0.06)',
        md: '0 2px 6px -1px rgb(11 44 32 / 0.10)',
        lg: '0 8px 16px -6px rgb(11 44 32 / 0.14)',
        xl: '0 12px 24px -8px rgb(11 44 32 / 0.18)',
        '2xl': '0 24px 48px -12px rgb(11 44 32 / 0.28)',
      },
    },
  },
  plugins: [],
}
