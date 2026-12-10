import { redirect } from "next/navigation";
import { SignOutButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { getOwnerState } from "@/lib/clerk-session";

export default async function NoAccessPage() {
  const { state, userId } = await getOwnerState();

  if (state === "signed-out") redirect("/sign-in");
  if (state === "owner") redirect("/");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">
        {state === "unconfigured" ? "Aplikasi belum dikonfigurasi" : "Akses ditolak"}
      </h1>
      <p className="text-muted-foreground max-w-md text-sm">
        {state === "unconfigured" ? (
          <>
            Env <code>OWNER_CLERK_ID</code> belum diisi, jadi tidak ada yang boleh masuk. Isi
            dengan Clerk user ID milikmu lalu restart server. User ID akun yang sedang login:{" "}
            <code className="text-foreground break-all">{userId}</code>
          </>
        ) : (
          "Tracker ini pribadi. Akun yang kamu pakai tidak punya akses."
        )}
      </p>
      <SignOutButton redirectUrl="/sign-in">
        <Button variant="outline">Sign out</Button>
      </SignOutButton>
    </main>
  );
}
