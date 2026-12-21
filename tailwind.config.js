/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        nova: {
          bg: "#141518",
          surface: "#1b1d22",
          surface2: "#20232a",
          border: "#2a2e36",
          borderSoft: "#23262d",
          text: "#f1f2f0",
          muted: "#b0b3b8",
          dim: "#858a92",
          accent: "#7fb3a2",
          accentDim: "#3f5f56",
          danger: "#d07a7a",
        },
      },
      fontFamily: {
        sans: [
          "Segoe UI Variable Text",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      boxShadow: {
        window: "0 18px 50px rgba(0,0,0,0.55)",
      },
      borderRadius: {
        window: "14px",
      },
      fontSize: {
        "2xs": ["10px", { lineHeight: "14px" }],
      },
    },
  },
  plugins: [],
};
