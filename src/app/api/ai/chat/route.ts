import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { readDb } from "@/lib/local/db";
import { summarize } from "@/lib/analytics";

const FALLBACK_REPLY =
  "I couldn't reach the AI service right now. Based on your saved data, here is what I suggest: track every expense for a week, cook at home twice more this week, and set a monthly savings target of 20% of income. Open the AI Assistant once Gemini is configured for personalized insights.";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const lastUser = [...messages].reverse().find((m: { role: string }) => m?.role === "user");
  const question = typeof lastUser?.content === "string" ? lastUser.content : "Give me my spending insights";

  let transactions: any[] = Array.isArray(body?.transactions) ? body.transactions : [];
  if (transactions.length === 0) {
    ensureLocalAdmin();
    const user = await getCurrentUser();
    if (user) {
      const db = readDb();
      transactions = db.transactions.filter((t) => t.user_id === user.id);
    }
  }
  transactions = transactions
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 50)
    .map((t) => ({ type: t.type, amount: t.amount, category: t.category, description: t.description, date: t.date }));

  const summary = summarize(transactions as never);
  const reply: { reply: string; aiGenerated: boolean } = { reply: FALLBACK_REPLY, aiGenerated: false };

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL ?? "gemini-1.5-flash" });
      const prompt = `You are SpendWise, a friendly financial coach for Indian college students. Answer the student's question using their spending data.
Transactions: ${transactions
        .slice(0, 30)
        .map((t) => `${t.type} ${t.amount} ${t.category} ${t.description} ${t.date}`)
        .join(", ")}
Summary: income=${summary.income}, expenses=${summary.expenses}, savings=${summary.savings}.
Question: ${question}
Provide a concise, practical, encouraging answer in under 150 words.`;
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      if (text) {
        reply.aiGenerated = true;
        reply.reply = text;
      }
    } catch (e) {
      console.warn("Gemini chat failed, using fallback", e);
    }
  }

  return NextResponse.json(reply);
}
