import type { Metadata } from "next";
import { Suspense } from "react";
import { Bone, TableSkeleton } from "@/components/admin/skeletons";
import { CategoryManager } from "@/components/admin/taxonomy/category-manager";
import { PageHeader } from "@/components/admin/ui";
import { listCategoriesWithCounts } from "@/lib/admin/taxonomy";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="Categories"
        description="The magazine’s sections. Each article belongs to at most one category, and each category has its own public page."
      />
      <Suspense fallback={<CategoriesSkeleton />}>
        <Categories />
      </Suspense>
    </div>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="flex items-center justify-between">
        <Bone className="h-3 w-48" />
        <Bone className="h-10 w-36" />
      </div>
      <TableSkeleton rows={6} cols={4} />
    </div>
  );
}

async function Categories() {
  await requireAdminPage();
  const categories = await listCategoriesWithCounts();
  return <CategoryManager categories={categories} />;
}
