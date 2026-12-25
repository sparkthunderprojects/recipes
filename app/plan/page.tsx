import type { Metadata } from "next";
import { PlanView } from "@/components/PlanView";

export const metadata: Metadata = { title: "Meal plan" };

export default function Page() {
  return (
    <div className="plan-page">
      <h1>Plan my week</h1>
      <PlanView />
    </div>
  );
}
