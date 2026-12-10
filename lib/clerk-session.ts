import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

/**
 * Clerk hanya jadi pintu login. Karena sign-up Clerk self-serve, akses data
 * dibatasi ke satu user: `OWNER_CLERK_ID`. Kalau env itu kosong, semua ditolak
 * (fail closed).
 */
export type OwnerState = "owner" | "signed-out" | "forbidden" | "unconfigured";

export async function getOwnerState(): Promise<{ state: OwnerState; userId: string | null }> {
  const { userId } = await auth();
  if (!userId) return { state: "signed-out", userId: null };

  const ownerId = process.env.OWNER_CLERK_ID?.trim();
  if (!ownerId) return { state: "unconfigured", userId };

  return { state: userId === ownerId ? "owner" : "forbidden", userId };
}

/** Untuk page & server action: signed-in sebagai pemilik, kalau tidak redirect. */
export async function requireOwner(): Promise<string> {
  const { state, userId } = await getOwnerState();

  if (state === "signed-out") redirect("/sign-in");
  // Bukan ke /sign-in: proxy akan memantulkan user yang sudah login kembali ke "/".
  if (state !== "owner") redirect("/no-access");

  return userId!;
}
