import { notFound } from "next/navigation";

/** Any unknown URL inside the app shows `(app)/not-found.tsx`, inside the shell, rather than Next's bare 404. */
export default function MissingPage() {
  notFound();
}
