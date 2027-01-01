import LoginClient from "../LoginClient";

export const metadata = {
  title: "Staff Login",
  description: "Official staff station login for पेट Protocols restaurant staff.",
};

export default async function StaffLoginPage({ searchParams }) {
  const params = await searchParams;
  const rawCallback = typeof params?.callbackUrl === "string" ? params.callbackUrl : null;
  const callbackUrl =
    rawCallback &&
    rawCallback.startsWith("/") &&
    !rawCallback.startsWith("//") &&
    !rawCallback.startsWith("/\\")
      ? rawCallback
      : null;

  return <LoginClient defaultRole="staff" callbackUrl={callbackUrl} />;
}
