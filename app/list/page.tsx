import type { Metadata } from "next";
import { ListView } from "@/components/ListView";

export const metadata: Metadata = { title: "Shopping list" };

export default function Page() {
  return (
    <>
      <h1>Shopping list</h1>
      <ListView />
    </>
  );
}
