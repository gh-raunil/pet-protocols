import AvailabilityClient from "./AvailabilityClient";

export const metadata = {
  title: "Menu Availability",
  description: "Choose which dishes customers can order right now.",
};

export default function AvailabilityPage() {
  return <AvailabilityClient />;
}
