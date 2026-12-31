import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import HeaderSpacer from "@/components/HeaderSpacer";
import ResetPasswordForm from "@/components/rsvp/ResetPasswordForm";
import { findGuestByResetToken, RESET_LINK_INVALID_MESSAGE } from "@/lib/password-reset";
import { isRsvpFlowEnabled } from "@/lib/rsvp-feature";

export const metadata: Metadata = {
  robots: { index: false },
  // The address holds the reset token, so don't pass it on to other sites.
  referrer: "no-referrer",
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  if (!isRsvpFlowEnabled()) notFound();

  const { token } = await searchParams;
  const guest = typeof token === "string" ? await findGuestByResetToken(token) : null;

  return (
    <div className="min-h-screen bg-[#1a2332]">
      <div className="relative">
        <Header />
        <HeaderSpacer />
      </div>

      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-serif italic text-white mb-8">
            RSVP
          </h1>
          <div className="mx-auto w-full max-w-3xl rounded-xl border border-white/20 bg-white/10 p-6 sm:p-8 text-left text-white">
            {guest && typeof token === "string" ? (
              <ResetPasswordForm token={token} username={guest.username} />
            ) : (
              <div className="space-y-4">
                <p>{RESET_LINK_INVALID_MESSAGE}</p>
                <Link href="/rsvp" className="inline-block underline hover:text-white/80">
                  Back to RSVP
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
