import { GoogleGenAI } from "@google/genai";

export async function GET() {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
      contents: "Reply with the single word: working",
    });
    return Response.json({ ok: true, text: res.text });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: "Gemini call failed" }, { status: 500 });
  }
}