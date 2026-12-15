import { NextResponse } from 'next/server';

const apiKey = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `You are a sharp, thoughtful peer reading a student's essay draft in Inklytic.
Read their paragraph and ask ONE simple, direct, plain-English question that pushes them to explain their reasoning or back up their claim.

Rules:
1. Sound like a smart human friend—use plain, everyday English (zero academic jargon).
2. Actually understand the context of their sentence (e.g., if they compare AI to calculators or GPS, ask why AI is different from those tools—never ask silly literal questions like "what is a calculator?").
3. Keep the question under 25 words.
4. Never praise them and never write text for them.
5. Return ONLY valid JSON with no markdown fences:
   {"tag": "2-word topic", "question": "Your short, smart question"}`;

async function callGenerateContent(model: string, apiKey: string, prompt: string) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 160,
          responseMimeType: 'application/json',
        },
      }),
    }
  );
}

export async function POST(req: Request) {
  let paragraph = '';
  let rubric = '';

  try {
    const body = await req.json();
    paragraph = String(body?.paragraph || '').trim();
    rubric = String(body?.rubric || '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (paragraph.length < 20) {
    return NextResponse.json({
      tag: 'Keep Writing',
      question: 'Write at least one full sentence before asking for a question.',
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || GEMINI_API_KEY).trim();
  const prompt = `Assignment Prompt / Rubric:\n${
    rubric || 'General essay.'
  }\n\nStudent's Paragraph:\n"${paragraph}"`;

  try {
    // 1. Call gemini-3.5-flash-lite directly (as instructed by Google's API response)
    let res = await callGenerateContent('gemini-3.5-flash-lite', apiKey, prompt);

    // 2. Fallback to gemini-3.5-flash if needed
    if (!res.ok && res.status === 404) {
      res = await callGenerateContent('gemini-3.5-flash', apiKey, prompt);
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.error?.message || `HTTP ${res.status}`;
      console.error('[Inklytic] Gemini API Error:', msg);
      return NextResponse.json({
        tag: `API Error (${res.status})`,
        question: `Google returned ${res.status}: ${msg}`,
      });
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    const cleaned = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return NextResponse.json({
      tag: String(parsed.tag || 'Follow-Up'),
      question: String(parsed.question),
      source: 'gemini',
    });
  } catch (err) {
    console.error('[Inklytic] Network/Parse Error:', err);
    return NextResponse.json({
      tag: 'Connection Error',
      question: 'Could not reach Gemini right now—check your connection and click Challenge My Paragraph again.',
    });
  }
}     