"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { AdminAppointmentsPanel } from "@/components/admin/admin-appointments";
import { AdminAccessManagement } from "@/components/admin/admin-access-management";
import { AdminAssessmentResults } from "@/components/admin/admin-assessment-results";
import { AdminClientEngagement } from "@/components/admin/admin-client-engagement";
import { AdminCrmPanel } from "@/components/admin/admin-crm";
import { AdminOverviewContent } from "@/components/admin/admin-overview";
import { AdminSidebar } from "@/components/shared/admin-sidebar";
import { AdminTopbar } from "@/components/shared/admin-topbar";
import {
  type AdminProfile,
  adminLogout,
  adminProfile,
  clearSession,
  hasSession,
  isSuperAdmin,
} from "@/lib/auth-api";

const LOGIN_PATH = "/login";

export function AdminDashboardShell({
  page = "overview",
  initialClientId,
}: {
  page?:
    | "overview"
    | "appointments"
    | "access"
    | "crm"
    | "engagement"
    | "assessment-results";
  initialClientId?: string;
}) {
  const router = useRouter();

  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    if (!hasSession()) {
      router.replace(LOGIN_PATH);
      return;
    }

    adminProfile()
      .then((profile) => {
        if (!isSuperAdmin(profile)) {
          clearSession();
          router.replace(LOGIN_PATH);
          return;
        }
        setAdmin(profile);
      })
      .catch(() => {
        clearSession();
        router.replace(LOGIN_PATH);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await adminLogout();
    } catch {
      // Clear local credentials even if the server is unavailable.
    }

    clearSession();
    router.replace(LOGIN_PATH);
  };

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-admin-canvas">
        <p className="flex items-center gap-2 font-sans text-[14px] text-admin-muted">
          <Loader2 className="size-4 animate-spin" />
          Checking your session…
        </p>
      </main>
    );
  }

  return (
    <div className="grid min-h-screen w-full max-w-full min-w-0 grid-cols-[minmax(0,1fr)] bg-admin-canvas lg:grid-cols-[286px_minmax(0,1fr)]">
      <AdminSidebar
        onLogout={handleSignOut}
        signingOut={signingOut}
        mobileOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
      />
      {page === "access" ? (
        <main className="w-full min-w-0 max-w-full overflow-x-hidden bg-admin-canvas px-4 pb-8 text-admin-text sm:px-6 lg:px-8">
          <AdminTopbar
            adminName={admin?.name}
            title="Access Management"
            onMenuClick={() => setMobileSidebarOpen(true)}
          />
          <AdminAccessManagement />
        </main>
      ) : page === "crm" ? (
        <main className="w-full min-w-0 max-w-full overflow-x-hidden bg-admin-canvas px-4 pb-8 text-admin-text sm:px-6 lg:px-8">
          <AdminTopbar
            adminName={admin?.name}
            title="CRM"
            onMenuClick={() => setMobileSidebarOpen(true)}
          />
          <AdminCrmPanel />
        </main>
      ) : page === "engagement" ? (
        <main className="w-full min-w-0 max-w-full overflow-x-hidden bg-admin-canvas px-4 pb-8 text-admin-text sm:px-6 lg:px-8">
          <AdminTopbar
            adminName={admin?.name}
            title="Client Engagement"
            onMenuClick={() => setMobileSidebarOpen(true)}
          />
          <Suspense
            fallback={
              <p className="mt-6 flex items-center gap-2 text-[14px] text-admin-muted">
                <Loader2 className="size-4 animate-spin" />
                Loading engagement…
              </p>
            }
          >
            <AdminClientEngagement />
          </Suspense>
        </main>
      ) : page === "assessment-results" ? (
        <main className="w-full min-w-0 max-w-full overflow-x-hidden bg-admin-canvas px-4 pb-8 text-admin-text sm:px-6 lg:px-8">
          <AdminTopbar
            adminName={admin?.name}
            title="Assessment Results"
            onMenuClick={() => setMobileSidebarOpen(true)}
          />
          <AdminAssessmentResults />
        </main>
      ) : page === "appointments" ? (
        <main className="w-full min-w-0 max-w-full overflow-x-hidden bg-admin-canvas px-4 pb-8 text-admin-text sm:px-6 lg:px-8">
          <AdminTopbar
            adminName={admin?.name}
            title="Appointments"
            onMenuClick={() => setMobileSidebarOpen(true)}
          />
          <div className="mx-auto mt-6 w-full min-w-0 max-w-[1500px]">
            <AdminAppointmentsPanel />
          </div>
        </main>
      ) : (
        <AdminOverviewContent
          adminName={admin?.name}
          initialClientId={initialClientId}
          onMenuClick={() => setMobileSidebarOpen(true)}
        />
      )}
    </div>
  );
}
