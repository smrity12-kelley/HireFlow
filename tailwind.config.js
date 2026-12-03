/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#172554",
          900: "#0F172A",
          800: "#172554",
          700: "#1E3A8A",
        },
        brand: {
          DEFAULT: "#5145CD",
          hover: "#4338CA",
          soft: "#EEF2FF",
          lavender: "#A78BFA",
        },
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#172033",
          muted: "#64748B",
          subtle: "#94A3B8",
        },
        line: {
          DEFAULT: "#E2E8F0",
          subtle: "#F1F5F9",
        },
        status: {
          success: "#0F766E",
          successBg: "#F0FDFA",
          successBorder: "#CCFBF1",
          warning: "#D97706",
          warningBg: "#FFFBEB",
          warningBorder: "#FEF3C7",
          danger: "#DC2626",
          dangerBg: "#FEF2F2",
          dangerBorder: "#FEE2E2",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        heading: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "14px",
        panel: "16px",
        control: "10px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(23, 32, 51, 0.04), 0 4px 14px rgba(23, 32, 51, 0.03)",
        elevated:
          "0 4px 12px rgba(23, 37, 84, 0.06), 0 12px 28px rgba(23, 32, 51, 0.06)",
      },
    },
  },
  plugins: [],
};
