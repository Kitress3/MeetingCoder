import type { Config } from 'tailwindcss';

export default {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slatepanel: '#101828',
        slateedge: '#1f2937',
        accent: '#16a34a',
        warm: '#f59e0b',
        danger: '#dc2626'
      },
      boxShadow: {
        float: '0 24px 80px rgba(15, 23, 42, 0.35)'
      }
    }
  },
  plugins: []
} satisfies Config;
