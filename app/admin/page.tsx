import type { Metadata } from "next";
import { AdminView } from "@/components/AdminView";

export const metadata: Metadata = { title: "Moderation" };

export default function Page() {
  return (
    <>
      <h1>Review queue</h1>
      <AdminView />
    </>
  );
}
