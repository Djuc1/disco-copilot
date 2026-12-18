import { z } from "zod";
import { answerQuestion } from "@/lib/answer";

const schema = z.object({
  question: z.string().trim().min(3).max(2000),
  ticket: z
    .object({
      disco: z.string().max(80).optional(),
      consumer: z.string().max(120).optional(),
      consumerNo: z.string().max(80).optional(),
      subject: z.string().max(300).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid question." },
      { status: 400 },
    );
  }

  const answer = answerQuestion(parsed.data.question, parsed.data.ticket);
  return Response.json(answer, {
    headers: { "Cache-Control": "no-store" },
  });
}
