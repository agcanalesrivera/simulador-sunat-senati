/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sunat: {
          navy: '#003876',
          blue: '#0F4C96',
          lightBlue: '#4A90D9',
          red: '#C0392B',
          gray: '#CCCCCC',
          lightGray: '#F5F5F5',
          darkGray: '#333333',
          white: '#FFFFFF',
        },
      },
      fontFamily: {
        sunat: ['Arial', 'Helvetica', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
