import { redirect } from "next/navigation";

export default function RegistrationClosedPage() {
  redirect("/login");
}
