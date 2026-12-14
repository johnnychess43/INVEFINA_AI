import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#07130F", forest: "#0D2B20", mint: "#B9F3D0", emerald: "#18A66A" }, boxShadow: { soft: "0 18px 60px rgba(0,0,0,.08)" } } },
  plugins: [],
};
export default config;
