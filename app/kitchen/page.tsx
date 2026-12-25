import type { Metadata } from "next";
import { PantryMatcher } from "@/components/PantryMatcher";
import { pantryOptions } from "@/lib/data";

export const revalidate = 3600;
export const metadata: Metadata = { title: "Cook from what you have", alternates: { canonical: "/kitchen" } };

export default async function KitchenPage() {
  return (
    <>
      <h1>My kitchen</h1>
      <p className="lede">Your ingredients stay here, so come back and cook whenever. Recipes needing the fewest extra things come first.</p>
      <PantryMatcher options={await pantryOptions()} limit={36} />
    </>
  );
}
