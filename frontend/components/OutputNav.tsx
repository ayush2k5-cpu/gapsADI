"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, Download, FileText } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { exportScreenplay } from "@/lib/api";

const NAV_ITEMS = [
  { label: "HUB", href: "/output", color: "#F5F5F5" },
  { label: "AD INTEL", href: "/output/ad", color: "#fd802e" },
  { label: "CHARACTERS", href: "/output/characters", color: "#fefacd" },
  { label: "MOODBOARD", href: "/output/moodboard", color: "#f1e194" },
  { label: "MULTILINGUAL", href: "/output/multilingual", color: "#acc8a2" },
];

/** Short project name taken from the story idea the user typed. */
export function defaultProjectName() {
  try {
    const idea: string = JSON.parse(localStorage.getItem("gapsadi_request") || "{}").story_idea || "";
    const text = idea.trim().replace(/\s+/g, " ");
    if (text.length <= 24) return text || "Untitled Project";
    return `${text.slice(0, 23).replace(/\s+\S*$/, "")}…`;
  } catch {
    return "Untitled Project";
  }
}

interface OutputNavProps {
  projectId?: string;
  projectName?: string;
  onProjectNameChange?: (name: string) => void;
}

export default function OutputNav({ projectId, projectName = "Untitled Project", onProjectNameChange }: OutputNavProps) {
  const pathname = usePathname();
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);

  useEffect(() => {
    if (projectName === "Untitled Project") onProjectNameChange?.(defaultProjectName());
    // Only on mount, so a name the user has cleared or edited is left alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A translated ScreenplayViewer announces its text while it is on screen.
  useEffect(() => {
    const onShown = (e: Event) => setTranslation((e as CustomEvent<string | null>).detail);
    window.addEventListener("translation_shown", onShown);
    return () => window.removeEventListener("translation_shown", onShown);
  }, []);

  const handleExport = async (format: string) => {
    if (!projectId || exporting) return;
    setExporting(format);
    setExportError(null);
    try {
      const blob = await exportScreenplay({
        project_id: projectId,
        format: format as "pdf" | "docx" | "txt",
        screenplay_override: translation || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `GAPS-ADI_${projectId.slice(0, 8)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed", err);
      setExportError(err instanceof Error && err.name === "RateLimitError" ? err.message : `${format.toUpperCase()} export failed — try again`);
      setTimeout(() => setExportError(null), 4000);
    } finally {
      setExporting(null);
    }
  };

  return (
    <header className="min-h-[56px] md:h-[56px] flex-shrink-0 bg-bg-surface border-b border-border-default flex flex-wrap md:flex-nowrap items-center px-3 md:px-6 gap-x-2 md:gap-6 relative z-50">
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 shrink-0">
        <Clapperboard size={15} className="text-brand-white" />
        <span className="font-display text-[15px] text-brand-white uppercase leading-none mt-0.5">GAPS-ADI</span>
      </Link>

      <div className="hidden md:block w-px h-5 bg-border-default" />

      {/* Section nav */}
      <nav className="order-last md:order-none w-full md:w-auto flex items-end gap-1 h-[40px] md:h-full md:flex-1 overflow-x-auto hide-scrollbar">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="relative h-full flex items-center px-3 font-display text-[12px] uppercase tracking-[0.1em] transition-colors whitespace-nowrap"
              style={{ color: isActive ? item.color : "#6B6560" }}
            >
              {item.label}
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute bottom-0 left-0 right-0 h-[2px]"
                  style={{ background: item.color }}
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Project name */}
      <input
        value={projectName}
        onChange={(e) => onProjectNameChange?.(e.target.value)}
        className="font-ui text-[13px] text-text-muted bg-transparent text-center focus:outline-none focus:text-text-primary flex-1 min-w-0 md:flex-none md:w-36 text-ellipsis border-b border-transparent focus:border-border-default transition-colors"
        placeholder="Project name..."
      />

      {/* Exports */}
      <div className="flex items-center gap-1 md:gap-1.5 shrink-0 py-3 md:py-0">
        <FileText size={12} className="hidden md:block text-text-muted" />
        {(["pdf", "docx", "txt"] as const).map((fmt) => (
          <button
            key={fmt}
            onClick={() => handleExport(fmt)}
            disabled={!!exporting}
            className={`px-2 md:px-3 py-1.5 rounded-[2px] font-ui text-[11px] uppercase tracking-wider border transition-colors
              ${exporting === fmt
                ? "bg-brand-white text-brand-black border-brand-white animate-pulse"
                : "border-border-default text-text-muted hover:border-brand-white hover:text-brand-white disabled:opacity-30"
              }`}
          >
            {exporting === fmt ? "..." : fmt.toUpperCase()}
          </button>
        ))}
      </div>

      {exportError && (
        <div role="alert" className="absolute top-full left-0 right-0 px-4 py-2.5 bg-pair1-dark border-b border-pair1-accent font-ui text-[12px] text-pair1-accent">
          {exportError}
        </div>
      )}
    </header>
  );
}
