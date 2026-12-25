import { revalidatePath } from "next/cache";

/**
 * Revalidates public portfolio routes and admin views so any admin edit
 * reflects immediately across the main page, project directory, and detail pages.
 */
export function revalidatePortfolio(projectSlug?: string | null) {
  try {
    revalidatePath("/", "layout");
    revalidatePath("/");
    revalidatePath("/projects");
    if (projectSlug) {
      revalidatePath(`/projects/${projectSlug}`);
    } else {
      revalidatePath("/projects/[slug]", "page");
    }
    revalidatePath("/admin-admin/dashboard", "layout");
  } catch (err) {
    console.warn("Revalidation skipped:", err);
  }
}
