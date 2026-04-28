import { redirect } from "next/navigation";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  const alreadyAuthenticated = await isAdminAuthenticated();

  if (alreadyAuthenticated) {
    redirect("/admin");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#1a2332] px-4">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-center text-4xl font-serif italic text-white">
          Admin Login
        </h1>
        <AdminLoginForm />
      </div>
    </main>
  );
}
