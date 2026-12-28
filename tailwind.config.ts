import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Defined in styles/globals.css, where they follow the device's light or dark setting
      colors: {
        bg: "var(--bg)",
        panel: "var(--panel)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        wall: "var(--wall)",
        danger: "var(--danger)",
      },
    },
  },
  plugins: [],
};
export default config;
