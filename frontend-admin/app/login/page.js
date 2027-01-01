import LoginClient from "./LoginClient";

export const metadata = {
  title: "Sign In",
  description: "Sign in to the पेट Protocols Restaurant Management & Kitchen Portal.",
};

export default async function RestaurantLoginPage({ searchParams }) {
  const params = await searchParams;
  const roleParam = typeof params?.role === "string" ? params.role : typeof params?.type === "string" ? params.type : "";
  const defaultRole = roleParam === "staff" ? "staff" : "admin";
  const rawCallback = typeof params?.callbackUrl === "string" ? params.callbackUrl : null;
  const callbackUrl =
    rawCallback &&
    rawCallback.startsWith("/") &&
    !rawCallback.startsWith("//") &&
    !rawCallback.startsWith("/\\")
      ? rawCallback
      : null;

  return <LoginClient defaultRole={defaultRole} callbackUrl={callbackUrl} />;
}
