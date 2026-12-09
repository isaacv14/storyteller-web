export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export function dbErrorMessage(error: { message?: string; code?: string } | null | undefined, fallback: string): string {
  if (!error) return fallback;
  const msg = (error.message || "").toLowerCase();
  if (error.code === "PGRST205" || (msg.includes("schema cache") && msg.includes("table"))) {
    return `${fallback} Database tables are missing. Run the Supabase migration (supabase/migrations/001_init.sql).`;
  }
  if (error.code === "42501" || msg.includes("permission denied") || msg.includes("row-level security")) {
    return `${fallback} Database permission denied. Check SUPABASE_SERVICE_ROLE_KEY.`;
  }
  if (error.code === "23505" || msg.includes("duplicate key")) {
    return `${fallback} This item already exists.`;
  }
  if (error.message) return `${fallback} (${error.message})`;
  return fallback;
}
