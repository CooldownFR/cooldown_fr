/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#008bfe',
          light: '#38a5ff',
          dark: '#0070cf',
          navy: '#11234b',
          midnight: '#15172e',
          card: '#16234f',
          surface: '#121a38',
          border: 'rgba(0, 139, 254, 0.2)',
          borderSubtle: 'rgba(255, 255, 255, 0.08)',
        },
        cooldown: {
          blue: '#008bfe',
          navy: '#11234b',
          midnight: '#15172e',
        },
        twitch: {
          DEFAULT: '#9146FF',
          hover: '#772CE8',
          light: '#A970FF',
          dark: '#5C16C5',
          muted: '#2D1B4E',
        },
        youtube: {
          DEFAULT: '#FF0000',
          hover: '#CC0000',
          light: '#FF4D4D',
          dark: '#990000',
          muted: '#401515',
        },
      },
      fontFamily: {
        sans: [
          'Urbanist',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        'glow-brand': '0 0 30px -5px rgba(0, 139, 254, 0.4)',
        'glow-twitch': '0 0 25px -5px rgba(145, 70, 255, 0.35)',
        'glow-youtube': '0 0 25px -5px rgba(255, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
