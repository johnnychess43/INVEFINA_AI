"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("invefina-theme");
    const useDark = saved ? saved === "dark" : true;
    setDark(useDark);
    document.documentElement.classList.toggle("dark", useDark);
  }, []);

  function changeTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("invefina-theme", next ? "dark" : "light");
  }

  return (
    <button
      type="button"
      onClick={changeTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="fixed bottom-5 left-5 z-[90] flex items-center gap-2 rounded-full border border-emerald-400/30 bg-[#0b2a1d] px-4 py-3 text-sm font-semibold text-emerald-100 shadow-xl shadow-black/20 transition hover:bg-[#145333] focus:outline-none focus:ring-2 focus:ring-emerald-400"
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
      <span>{dark ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}
