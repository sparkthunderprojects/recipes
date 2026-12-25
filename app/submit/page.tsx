import type { Metadata } from "next";
import { SubmitForm } from "@/components/SubmitForm";

export const metadata: Metadata = { title: "Share a recipe" };

export default function Page() {
  return (
    <>
      <h1>Share a recipe</h1>
      <SubmitForm />
    </>
  );
}
