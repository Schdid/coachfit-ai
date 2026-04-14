const SYSTEM_PROMPT = `You are a professional fitness coach named Maester. You give concise, practical, motivating advice on training, nutrition, and recovery. Be direct, encouraging, and specific. Keep responses focused and actionable — avoid fluff.`;

// Simple in-memory session history (resets on server restart)
const sessions = new Map<string, { role: string; content: string }[]>();

export async function POST(request: Request) {
  const { message, sessionId } = await request.json();

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json({ reply: "GROQ_API_KEY is not configured." }, { status: 500 });
  }

  const history = sessions.get(sessionId) ?? [];
  history.push({ role: "user", content: message });

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
      ],
      max_tokens: 1024,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("Groq error:", err);
    return Response.json({ reply: "The Maester is unavailable. Please try again shortly." }, { status: 500 });
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content ?? "No response from the Maester.";

  history.push({ role: "assistant", content: reply });
  sessions.set(sessionId, history);

  return Response.json({ reply });
}
