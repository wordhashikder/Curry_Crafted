import type { Metadata } from "next";
import { ProfileView } from "@/components/dashboard/profile-view";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser("/account/details");
  return <ProfileView user={user} />;
}
