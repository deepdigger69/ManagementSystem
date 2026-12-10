import { Hammer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="card">
        <EmptyState icon={Hammer} title="Coming soon" description="This module is being built next." />
      </div>
    </>
  );
}
