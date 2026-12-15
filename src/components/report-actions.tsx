"use client";
export default function ReportActions() {
  return <button type="button" onClick={() => window.print()} className="rounded-xl bg-[#15945b] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#117a4a]">Print / Save as PDF</button>;
}
