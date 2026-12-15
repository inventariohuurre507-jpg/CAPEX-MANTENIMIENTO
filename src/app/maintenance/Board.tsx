"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { moveMaintenanceProjectStatus } from "./actions";
import { PROJECT_STATUS_LABEL } from "@/lib/constants";

type BoardProject = {
  id: string;
  code: string;
  projectName: string;
  owner: string | null;
  category: string | null;
  site: string | null;
  projectStatus: string;
};

const COLUMNS = [
  { status: "UPCOMING", dot: "bg-slate-400" },
  { status: "ONGOING", dot: "bg-blue-500" },
  { status: "CLOSED", dot: "bg-emerald-500" },
] as const;

export function Board({ projects }: { projects: BoardProject[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [localProjects, setLocalProjects] = useState(projects);

  useEffect(() => {
    setLocalProjects(projects);
  }, [projects]);

  const byStatus = (status: string) => localProjects.filter((p) => p.projectStatus === status);

  function handleDrop(status: string) {
    setDragOverStatus(null);
    if (!draggingId) return;
    const project = localProjects.find((p) => p.id === draggingId);
    if (!project || project.projectStatus === status) {
      setDraggingId(null);
      return;
    }
    // optimistic move, then persist
    setLocalProjects((prev) =>
      prev.map((p) => (p.id === draggingId ? { ...p, projectStatus: status } : p))
    );
    const id = draggingId;
    setDraggingId(null);
    startTransition(async () => {
      await moveMaintenanceProjectStatus(id, status);
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {COLUMNS.map((col) => (
        <div
          key={col.status}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverStatus(col.status);
          }}
          onDragLeave={() => setDragOverStatus((s) => (s === col.status ? null : s))}
          onDrop={() => handleDrop(col.status)}
          className={
            "rounded-xl border-2 border-dashed p-3 min-h-[200px] transition " +
            (dragOverStatus === col.status
              ? "border-teal-400 bg-teal-50/60"
              : "border-slate-200 bg-slate-50/40")
          }
        >
          <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-slate-700">
            <span className={`w-2 h-2 rounded-full ${col.dot}`} />
            {PROJECT_STATUS_LABEL[col.status]}
            <span className="text-slate-400 font-normal">({byStatus(col.status).length})</span>
          </div>

          <div className="space-y-2">
            {byStatus(col.status).map((p) => (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDraggingId(p.id)}
                onDragEnd={() => setDraggingId(null)}
                className={
                  "bg-white rounded-lg border border-slate-200 shadow-sm p-2.5 cursor-grab active:cursor-grabbing transition " +
                  (draggingId === p.id ? "opacity-40" : "hover:shadow-md")
                }
              >
                <Link
                  href={`/maintenance/${encodeURIComponent(p.code)}`}
                  className="font-medium text-sm text-teal-700 hover:underline"
                >
                  {p.projectName}
                </Link>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">{p.code}</div>
                <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-2">
                  {p.owner && <span>{p.owner}</span>}
                  {p.category && <span className="text-slate-300">· {p.category}</span>}
                </div>
              </div>
            ))}
            {byStatus(col.status).length === 0 && (
              <div className="text-xs text-slate-400 italic py-4 text-center">Sin proyectos.</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
