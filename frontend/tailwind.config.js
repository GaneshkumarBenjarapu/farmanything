/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'brand-green': '#00a368',
        'brand-light-green': '#e6f6f0',
      }
    },
  },
  plugins: [],
}
