import { Suspense } from "react";
import { Dashboard } from "@/components/Dashboard";

export default function Home() {
  return (
    <main className="flex-1 bg-zinc-50">
      <Suspense>
        <Dashboard />
      </Suspense>
    </main>
  );
}
