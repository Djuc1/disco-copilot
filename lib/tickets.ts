import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Ticket, TicketStatus } from "./types";

const TICKETS_PATH = path.join(process.cwd(), "data", "tickets.json");

export function loadTickets(): Ticket[] {
  return JSON.parse(readFileSync(TICKETS_PATH, "utf8")) as Ticket[];
}

export function saveTickets(tickets: Ticket[]): void {
  writeFileSync(TICKETS_PATH, `${JSON.stringify(tickets, null, 2)}\n`);
}

export function updateTicket(
  id: string,
  patch: { status: TicketStatus; note?: string; actor?: string },
): Ticket | null {
  const tickets = loadTickets();
  const ticket = tickets.find((item) => item.id === id);
  if (!ticket) return null;
  ticket.status = patch.status;
  ticket.history.push({
    at: new Date().toISOString(),
    actor: patch.actor?.trim() || "Desk agent",
    note: patch.note?.trim() || `Status changed to ${patch.status}.`,
    status: patch.status,
  });
  saveTickets(tickets);
  return ticket;
}
