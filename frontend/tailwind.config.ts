import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F7F7F5',
        ink: '#0C0E12',
        slate: '#525866',
        hairline: '#E6E8EC',
        accent: {
          DEFAULT: '#FF4500',
          hover: '#E03D00',
          soft: '#FFF2EC',
          muted: '#FFD6C4',
        },
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(12, 14, 18, 0.04), 0 4px 16px rgba(12, 14, 18, 0.04)',
        elevated: '0 8px 30px rgba(12, 14, 18, 0.08)',
        accent: '0 6px 20px -4px rgba(255, 69, 0, 0.42)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        seatPop: {
          '0%': { transform: 'scale(0.88)' },
          '55%': { transform: 'scale(1.07)' },
          '100%': { transform: 'scale(1)' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'seat-pop': 'seatPop 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'slide-in': 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};

export default config;
