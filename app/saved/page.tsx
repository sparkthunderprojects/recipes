import type { Metadata } from "next";
import { SavedView } from "@/components/SavedView";

export const metadata: Metadata = { title: "Saved recipes" };

export default function Page() {
  return (
    <>
      <h1>Saved recipes</h1>
      <SavedView />
    </>
  );
}
