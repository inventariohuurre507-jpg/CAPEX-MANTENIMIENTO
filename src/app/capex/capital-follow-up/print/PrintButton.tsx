"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="px-3 py-1.5 text-sm rounded-md bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
    >
      Imprimir / Guardar PDF
    </button>
  );
}
