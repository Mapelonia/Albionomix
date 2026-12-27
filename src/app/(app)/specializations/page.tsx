import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { NewSpecsNotice } from "@/components/specializations/new-specs-notice";
import { SpecializationsView } from "@/components/specializations/specializations-view";
import { catalogSource, nodesOfKind, toUiNode } from "@/lib/albion/specializations/catalog";
import { requireUser } from "@/lib/auth/session";
import { getSpecializationLevels } from "@/server/queries/specializations";

export const metadata: Metadata = { title: "Specialization Manager" };

export default async function SpecializationsPage() {
  const user = await requireUser();
  const [crafting, refining] = await Promise.all([
    getSpecializationLevels(user.id, "crafting"),
    getSpecializationLevels(user.id, "refining"),
  ]);

  return (
    <>
      <PageHeader
        title="Specialization Manager"
        description="Enter the levels shown on your in-game Destiny Board. Node ids, maximum levels and bonuses come from the Albion Online game data."
      />
      <NewSpecsNotice userId={user.id} link={false} />
      <SpecializationsView
        crafting={{ nodes: nodesOfKind("crafting").map(toUiNode), saved: crafting }}
        refining={{ nodes: nodesOfKind("refining").map(toUiNode), saved: refining }}
      />
      <p className="text-xs text-muted-foreground">
        Data: Albion Online data dumps from{" "}
        <a
          className="underline underline-offset-4 hover:text-foreground"
          href={`https://github.com/${catalogSource.repo}/tree/${catalogSource.commit}`}
          target="_blank"
          rel="noreferrer"
        >
          {catalogSource.repo}
        </a>{" "}
        (commit {catalogSource.commit.slice(0, 7)}). Item images from the official Albion Online render service.
      </p>
    </>
  );
}
