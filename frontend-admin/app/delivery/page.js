import DeliveryClient from "./DeliveryClient";

export const metadata = {
  title: "Delivery Operations Portal",
  description: "Live delivery transit, order breakdown, addresses, and payment collection tracking.",
};

export default function DeliveryPage() {
  return <DeliveryClient />;
}
