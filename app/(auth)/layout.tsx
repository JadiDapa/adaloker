import Image from "next/image";

/** Sign-in / sign-up frame: logo on top, full-bleed on phones (Clerk's card
 * already reads as a screen there), a raised card on larger screens. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="pt-safe pb-safe flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-4 py-8">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <Image src="/images/logo.png" alt="" width={36} height={36} priority />
        Adaloker
      </div>
      <div className="md:neu-raised-lg w-full max-w-md md:w-auto md:max-w-none md:rounded-4xl md:p-2 [&_.cl-rootBox]:mx-auto [&_.cl-rootBox]:w-full [&_.cl-cardBox]:w-full [&_.cl-cardBox]:max-w-full">
        {children}
      </div>
    </div>
  );
}
