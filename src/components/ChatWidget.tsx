"use client";

import { useState, useRef, useEffect } from "react";

type Msg = { role: "user" | "assistant"; content: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setError(null);
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error consultando el chat.");
      } else {
        setMessages([...next, { role: "assistant", content: data.text }]);
      }
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-3">
      {open && (
        <div className="w-80 sm:w-96 h-[28rem] rounded-xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="px-3 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between">
            <span className="text-sm font-semibold">Consulta rápida</span>
            <button
              onClick={() => setOpen(false)}
              className="text-white/80 hover:text-white text-lg leading-none"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 bg-slate-50">
            {messages.length === 0 && (
              <div className="text-xs text-slate-400 mt-2">
                Preguntá algo como &quot;¿cuánto llevamos gastado en 36805?&quot; o &quot;lista los
                proyectos ongoing&quot;.
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  "text-sm rounded-lg px-3 py-1.5 max-w-[85%] whitespace-pre-wrap " +
                  (m.role === "user"
                    ? "bg-indigo-600 text-white ml-auto"
                    : "bg-white border border-slate-200 text-slate-700")
                }
              >
                {m.content}
              </div>
            ))}
            {loading && (
              <div className="text-sm rounded-lg px-3 py-1.5 bg-white border border-slate-200 text-slate-400 w-fit">
                Pensando…
              </div>
            )}
            {error && (
              <div className="text-xs rounded-lg px-3 py-1.5 bg-rose-50 text-rose-600 border border-rose-200">
                {error}
              </div>
            )}
          </div>

          <div className="p-2 border-t border-slate-200 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
              placeholder="Preguntá algo..."
              className="flex-1 border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button
              onClick={send}
              disabled={loading}
              className="px-3 py-1.5 rounded-md text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              Enviar
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg flex items-center justify-center hover:scale-105 transition"
        aria-label="Abrir chat"
      >
        <svg viewBox="0 0 24 24" className="w-6 h-6">
          <path
            d="M4 4h16v12H8l-4 4V4z"
            stroke="white"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
