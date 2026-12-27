import { hasNewSpecializations } from "@/server/queries/onboarding";
import { NewSpecsBanner } from "@/components/specializations/new-specs-banner";
/** Shown to accounts that finished setup before the newest specializations existed. */
export async function NewSpecsNotice({ userId, link = true }: { userId: string; link?: boolean }) {
  if (!(await hasNewSpecializations(userId))) return null;
  return <NewSpecsBanner link={link} />;
}