import { requireAccount } from "@/lib/clerk-session";
import { PersonalProfileService } from "@/servers/services/personal-profile.service";
import { AppShell } from "@/components/shared/AppShell";
import { ApplicationLetterCard } from "@/components/profile/ApplicationLetterCard";
import { listApplicationLetters } from "@/app/action/application-letter.action";

export default async function LettersPage() {
  const account = await requireAccount();
  const [profile, letters] = await Promise.all([
    PersonalProfileService.getByAccountId(account.id),
    listApplicationLetters(),
  ]);

  return (
    <AppShell
      title="Application letters"
      subtitle="Generate a cover letter PDF from your saved template. Letters are kept for 7 days, then automatically deleted."
    >
      <ApplicationLetterCard letterTemplate={profile?.letterTemplate ?? null} letters={letters} />
    </AppShell>
  );
}
