import { ProjectWizard } from "@/components/projects/ProjectWizard";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectWizard mode="edit" projectId={id} />;
}
