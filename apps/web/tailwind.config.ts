import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F5F4FC",
        surface: "#FFFFFF",
        ink: "#17143B",
        muted: "#625F83",
        border: "#E3DFF4",
        primary: {
          DEFAULT: "#7138E8",
          dark: "#5323C9",
          soft: "#EDE7FF",
        },
        sidebar: "#211D59",
        success: { DEFAULT: "#087B45", bg: "#DDF8E8" },
        warning: { DEFAULT: "#936010", bg: "#FFF0CF" },
        danger: { DEFAULT: "#B52F4A", bg: "#FDE7EC" },
      },
      borderRadius: {
        control: "8px",
        card: "14px",
        large: "20px",
      },
      boxShadow: {
        card: "0 4px 18px rgba(49,46,129,0.03)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
