import { AppHeader } from "@/components/layout/AppHeader";
import { DemoTripExplorer } from "@/components/demo/DemoTripExplorer";
import { DEMO_TRIP_BUNDLE } from "@/mocks/demo-trip";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <AppHeader mode="demo" />
      <DemoTripExplorer bundle={DEMO_TRIP_BUNDLE} />
    </div>
  );
}
