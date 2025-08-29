/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bubble: "#F2F6FF",
        grape: "#6E59A5",
        mint: "#A8E6CF",
        peach: "#FFD3B6",
        lemon: "#FDFFB6"
      }
    },
  },
  plugins: [],
}
