import { toast } from "sonner";
import { errorMessages } from "@/lib/admin/api";

export function ErrorBullets({ messages }: { messages: string[] }) {
  if (messages.length <= 1) return <span>{messages[0]}</span>;
  return (
    <ul className="list-disc space-y-1 ps-4">
      {messages.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}

/** Show a toast for an API error; joined backend errors (" | ") become bullets. */
export function toastError(err: unknown, title = "خطا در انجام عملیات") {
  const messages = errorMessages(err);
  toast.error(title, { description: <ErrorBullets messages={messages} />, duration: 7000 });
  return messages;
}

export function toastSuccess(message: string, description?: string) {
  toast.success(message, description ? { description } : undefined);
}

/** Extract 1-based row numbers from "ردیف X" prefixed bulk errors. */
export function rowsFromErrors(messages: string[]): Set<number> {
  const rows = new Set<number>();
  for (const m of messages) {
    const match = m.match(/ردیف\s+([0-9۰-۹]+)/);
    if (match) {
      const n = Number(match[1].replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776)));
      if (!Number.isNaN(n)) rows.add(n);
    }
  }
  return rows;
}
