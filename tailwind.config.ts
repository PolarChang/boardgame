import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        parchment: {
          DEFAULT: "rgb(var(--parchment) / <alpha-value>)",
          dark: "rgb(var(--parchment-dark) / <alpha-value>)",
          light: "rgb(var(--parchment-light) / <alpha-value>)",
        },
        grid: {
          line: "rgb(var(--grid-line) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--ink) / <alpha-value>)",
          dark: "rgb(var(--ink-dark) / <alpha-value>)",
          light: "rgb(var(--ink-light) / <alpha-value>)",
          muted: "rgb(var(--ink-muted) / <alpha-value>)",
        },
        "euro-blue": {
          DEFAULT: "#2c5d63",
          dark: "#1e3d59",
          light: "#3d7a82",
        },
        "wax-red": {
          DEFAULT: "#a84343",
          dark: "#8a3535",
          light: "#c45a5a",
        },
        brass: {
          DEFAULT: "rgb(var(--brass) / <alpha-value>)",
          dark: "rgb(var(--brass-dark) / <alpha-value>)",
          light: "rgb(var(--brass-light) / <alpha-value>)",
        },
        sepia: {
          DEFAULT: "#6b4423",
          light: "#8b6914",
        },
        /* Dark mode variants (Linear obsidian-slate palette with crisp hairline borders) */
        "dark-parchment": {
          DEFAULT: "#0f1014",
          dark: "#14151a",
          light: "#18191f",
        },
        "dark-grid": {
          line: "#262833",
        },
        "dark-ink": {
          DEFAULT: "#d0d6e0",
          dark: "#f7f8f8",
          light: "#8a8f98",
          muted: "#767b85",
        },
        "dark-brass": {
          DEFAULT: "#7b85e8",
          dark: "#5e6ad2",
          light: "#a5b0f5",
        },
      },
      fontFamily: {
        heading: ["Cinzel", "serif"],
        body: ["DM Sans", "sans-serif"],
        elegant: ["Cormorant Garamond", "serif"],
        display: ["Playfair Display", "serif"],
        "chinese-heading": ["Noto Sans TC", "Cinzel", "serif"],
        "chinese-body": ["Noto Sans TC", "DM Sans", "sans-serif"],
      },
      boxShadow: {
        euro: "0 2px 8px rgba(45, 36, 30, 0.08)",
        "euro-lg": "0 4px 16px rgba(197, 160, 89, 0.15)",
        wax: "0 1px 3px rgba(168, 67, 67, 0.4)",
        "dark-euro": "0 2px 8px rgba(0, 0, 0, 0.3)",
        "dark-euro-lg": "0 4px 16px rgba(197, 160, 89, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;