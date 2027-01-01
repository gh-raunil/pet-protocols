import { cache } from "react";
import { notFound } from "next/navigation";
import ProductDetailClient from "./ProductDetailClient";

const fetchProductById = cache(async (id) => {
  const defaultBackendUrl =
    process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:4000"
      : "https://pet-protocols-backend.vercel.app";
  const backendUrl = process.env.BACKEND_INTERNAL_URL || defaultBackendUrl;

  const response = await fetch(`${backendUrl}/api/products/${id}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(process.env.NODE_ENV === "development" ? 30000 : 8000),
  });

  if (response.status === 404 || response.status === 400) {
    return { status: response.status, product: null };
  }

  if (!response.ok) {
    return { status: response.status, error: `Kitchen service error (${response.status}). Please try again later.` };
  }

  const data = await response.json();
  return { status: 200, product: data?.product || null };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const result = await fetchProductById(id);
    if (!result?.product) return { title: "Dish Details" };
    return {
      title: result.product.name || "Dish Details",
      description: result.product.description || "Order fresh food on पेट Protocols.",
    };
  } catch {
    return { title: "Dish Details" };
  }
}

export default async function ProductPage({ params }) {
  const { id } = await params;

  let result;
  try {
    result = await fetchProductById(id);
  } catch (err) {
    console.error(`ProductPage SSR: Network error or timeout fetching product "${id}":`, err?.message || err);
    throw new Error("Unable to connect to kitchen service. Please check your connection and try again.");
  }

  // If item is truly not found or ID is malformed (404 or 400), render Next.js notFound page
  if (result.status === 404 || result.status === 400) {
    notFound();
  }

  // If backend returned a 5xx server error, trigger Next.js error boundary rather than pretending it's 404
  if (result.error) {
    console.error(`ProductPage SSR: Server responded with status ${result.status} for product "${id}"`);
    throw new Error(result.error);
  }

  if (!result.product) {
    notFound();
  }

  return <ProductDetailClient product={result.product} />;
}
