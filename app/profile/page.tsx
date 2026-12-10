import { requireOwner } from "@/lib/clerk-session";
import { PersonalProfileService } from "@/servers/services/personal-profile.service";
import { UserButton } from "@clerk/nextjs";
import { AppShell } from "@/components/shared/AppShell";
import { ToggleTheme } from "@/components/shared/ToggleTheme";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { ResumeCard } from "@/components/profile/ResumeCard";
import { DocumentsCard } from "@/components/profile/DocumentsCard";
import type { PersonalProfileFormDTO } from "@/servers/validators/personal-profile.validator";

export default async function ProfilePage() {
  await requireOwner();
  const profile = await PersonalProfileService.get();

  const defaultValues: PersonalProfileFormDTO = {
    personalData: (profile.personalData as PersonalProfileFormDTO["personalData"]) ?? [],
    contactInfo: (profile.contactInfo as PersonalProfileFormDTO["contactInfo"]) ?? [],
    educations: (profile.educations as PersonalProfileFormDTO["educations"]) ?? [],
    workExperience: (profile.workExperience as PersonalProfileFormDTO["workExperience"]) ?? [],
    organizations: (profile.organizations as PersonalProfileFormDTO["organizations"]) ?? [],
    skills: (profile.skills as PersonalProfileFormDTO["skills"]) ?? [],
    languages: (profile.languages as PersonalProfileFormDTO["languages"]) ?? [],
  };

  return (
    <AppShell
      title="Your profile"
      subtitle="Private to you — used to prefill applications and keep your CV data in one place."
      mobileActions={
        <>
          <ToggleTheme />
          <span className="flex size-11 items-center justify-center">
            <UserButton />
          </span>
        </>
      }
    >
      <div className="space-y-4 lg:space-y-6">
        <ResumeCard resumeUrl={profile.resumeUrl} resumeName={profile.resumeName} />
        <DocumentsCard documents={profile.documents} />
        <ProfileForm defaultValues={defaultValues} />
      </div>
    </AppShell>
  );
}
