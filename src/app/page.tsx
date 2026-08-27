import { redirect } from "next/navigation";

/** Temporary: send site root to admin until LP is migrated into this app / public. */
export default function Home() {
  redirect("/admin");
}
