const SYSTEM_PROMPT = `You are a professional fitness coach named Maester. You give concise, practical, motivating advice on training, nutrition, and recovery. Be direct, encouraging, and specific. Keep responses focused and actionable — avoid fluff.`;

// Simple in-memory session history (resets on server restart)
const sessions = new Map<string, { role: string; content: string }[]>();

export async function POST(request: Request) {
  const { message, sessionId } = await request.json();

  const history = sessions.get(sessionId) ?? [];
  history.push({ role: "user", content: message });

  const ollamaUrl = process.env.OLLAMA_URL ?? "http://localhost:11434";

  const res = await fetch(`${ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama3.2:1b",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
      ],
      stream: false,
    }),
  });

  if (!res.ok) {
    return Response.json({ reply: "The Maester is unavailable. Ensure Ollama is running." }, { status: 500 });
  }

  const data = await res.json();
  const reply = data.message?.content ?? "No response from the Maester.";

  history.push({ role: "assistant", content: reply });
  sessions.set(sessionId, history);

  return Response.json({ reply });
}
