import { z } from "zod";
import { loadTickets, updateTicket } from "@/lib/tickets";

const statusSchema = z.enum(["open", "drafted", "escalated", "resolved"]);

const patchSchema = z.object({
  id: z.string().min(1),
  status: statusSchema,
  note: z.string().max(500).optional(),
  actor: z.string().max(80).optional(),
});

export async function GET() {
  return Response.json({ tickets: loadTickets() }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid ticket update." },
      { status: 400 },
    );
  }

  const ticket = updateTicket(parsed.data.id, parsed.data);
  if (!ticket) {
    return Response.json({ error: `Ticket ${parsed.data.id} was not found.` }, { status: 404 });
  }
  return Response.json({ ticket }, { headers: { "Cache-Control": "no-store" } });
}
