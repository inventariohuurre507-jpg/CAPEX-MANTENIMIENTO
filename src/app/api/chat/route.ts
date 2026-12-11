import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { anthropic, CHAT_MODEL } from "@/lib/anthropic";
import { chatTools } from "@/lib/chatTools";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Eres un asistente de consulta rápida para una app interna de seguimiento de
proyectos CAPEX y mejoras de mantenimiento. Respondes en español, corto y directo.

Reglas:
- Nunca inventes números. Toda cifra (budget, gasto, %, fechas, ahorro, payback) debe venir de una
  llamada a herramienta. Si no tienes el dato, dilo en vez de adivinar.
- Si el usuario menciona un código sin especificar si es CAPEX o mantenimiento, prueba primero como
  CAPEX; si no existe, prueba como mantenimiento.
- Sé breve: números y una frase de contexto, no párrafos largos.`;

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function POST(req: NextRequest) {
  let body: { messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const history = body.messages ?? [];
  if (history.length === 0) {
    return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  }

  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  try {
    const finalMessage = await anthropic.beta.messages.toolRunner({
      model: CHAT_MODEL,
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      tools: chatTools,
      messages,
    });

    const text = finalMessage.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    return NextResponse.json({ text: text || "No tengo una respuesta para eso." });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { error: "API key de Anthropic inválida o faltante (ANTHROPIC_API_KEY en .env)." },
        { status: 500 }
      );
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `Error de la API: ${err.message}` }, { status: 500 });
    }
    console.error(err);
    return NextResponse.json({ error: "Error inesperado en el chat." }, { status: 500 });
  }
}
