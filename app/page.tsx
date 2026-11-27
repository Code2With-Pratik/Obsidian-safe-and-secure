import type { Metadata } from "next";
import SplashPage from "./splash-view";

export const metadata: Metadata = {
  alternates: { canonical: "/" }
};

export default function Home() {
  return <SplashPage />;
}
