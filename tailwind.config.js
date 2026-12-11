/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        fuel: {
          green: '#66856f',
          ink: '#26342b',
          canvas: '#f7f8f4',
        },
      },
    },
  },
  plugins: [],
}
