import { redirect } from "next/navigation";

export default function MobileStockIntakeRedirectPage() {
  redirect("/mobile/scan-inventory");
}
