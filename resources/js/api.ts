export type User = { id: number; name: string; email: string; birth_date: string | null; age: number | null; phone_number: string | null; is_staff: boolean; role: 'resident' | 'staff' | 'admin'; active: boolean };
export type Ticket = { id: number; number: string; date: string; session: 'morning' | 'afternoon' | null; type: string; document_type: string; status: string; created_at: string; name?: string | null; email?: string | null; queue_order?: number | null; priority_kind?: string | null; original_number?: string | null };
export type TicketBoard = { date: string; serving: { number: string; type: string; document_type: string } | null; next: { number: string; type: string; document_type: string } | null; priority: { number: string; type: string; document_type: string }[]; regular: { number: string; type: string; document_type: string }[]; updated_at: string };
export type Availability = { date: string; bookable: boolean; morning_remaining: number; afternoon_remaining: number; hours: { morning: string[]; afternoon: string[] }; grace_minutes: number };
export type Application = { reference: string; document_type: string; status: string; queue_number: string | null; service_window: number | null; created_at: string };
export type Queue = {
  serving: { number: string; document_type: string; window: number | null } | null;
  serving_all: { number: string; document_type: string; window: number | null }[];
  next: { number: string; document_type: string } | null;
  counts: Record<string, number>;
  served_month: number;
  updated_at: string;
};

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-CSRF-TOKEN', csrf);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errors = data.errors ? Object.values(data.errors).flat().join(' ') : '';
    throw new Error(errors || data.message || `Request failed (${response.status})`);
  }
  if (data.csrf) {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
    if (meta) meta.content = data.csrf;
  }
  return data as T;
}
