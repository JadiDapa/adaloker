const ALIASES: Record<string, string> = {
  jobstreet: "Jobstreet",
  "jobstreet.com": "Jobstreet",
  "id.jobstreet.com": "Jobstreet",
  disnaker: "Disnakerja",
  disnakerja: "Disnakerja",
  "disnakerja.com": "Disnakerja",
};

/** Menyeragamkan ejaan "Sumber" supaya filter tidak pecah jadi beberapa platform. */
export function normalizeSourcePlatform(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return ALIASES[trimmed.toLowerCase().replace(/^www\./, "")] ?? trimmed;
}
