import { PublicFooterSection } from "@/components/landing/public-footer-section";
import { PublicSiteHeader } from "@/components/landing/public-site-header";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ScheduleAppointmentProvider } from "@/components/schedule/schedule-provider";
import { getServerAccount } from "@/lib/server-auth";

export const metadata = {
  robots: { index: true, follow: true },
};

export default async function PublicLegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await getServerAccount();

  if (account) {
    return (
      <ScheduleAppointmentProvider>
        <SiteHeader />
        <main id="main" className="relative z-0 flex-1">
          {children}
        </main>
        <SiteFooter />
        <ScrollToTop />
      </ScheduleAppointmentProvider>
    );
  }

  return (
    <ScheduleAppointmentProvider>
      <div className="flex min-h-screen flex-col bg-white">
        <PublicSiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <PublicFooterSection />
        <ScrollToTop />
      </div>
    </ScheduleAppointmentProvider>
  );
}
