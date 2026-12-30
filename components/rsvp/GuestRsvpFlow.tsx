"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { isRsvpClosed, RSVP_CLOSED_MESSAGE, RSVP_DEADLINE_LABEL } from "@/lib/rsvp-deadline";

type AcceptanceStatus = "PENDING" | "ACCEPTED" | "DECLINED";
type RsvpUserType = "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";
type RoomOfferStatus = "NONE" | "OFFERED" | "ACCEPTED" | "REJECTED";
type RoomDecision = "FULL_WEEKEND" | "SELECTED_NIGHTS" | "DECLINED";

type Child = {
  id?: string;
  name: string;
  age: string;
  dietaryPreferences: string;
};

type InviteeSummaryItem = {
  name: string;
  status: AcceptanceStatus;
  isPlusOne?: boolean;
};

type RoomDetails = {
  id: string;
  name: string;
  floor: number;
  hasEnsuiteBathroom: boolean;
  bedType: string;
  allowsCampBedsForChildren: boolean;
};

type Guest = {
  id: string;
  username: string;
  userType: RsvpUserType;
  primaryGuestName: string;
  secondaryGuestName: string | null;
  primaryAcceptanceStatus: AcceptanceStatus;
  secondaryAcceptanceStatus: AcceptanceStatus | null;
  bringingChildren: boolean | null;
  respondedAt: string | null;
  roomOfferStatus: RoomOfferStatus;
  roomId: string | null;
  wantsFridayNight: boolean | null;
  wantsSaturdayNight: boolean | null;
  wantsSundayNight: boolean | null;
  room: RoomDetails | null;
  children: Array<{
    id: string;
    name: string;
    age: number;
    dietaryPreferences: string | null;
  }>;
};

function isValidChildAge(age: string) {
  const value = Number(age);
  return age.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 17;
}

function deriveRoomDecision(guest: Guest): RoomDecision | null {
  if (
    !guest.roomId ||
    (guest.roomOfferStatus !== "OFFERED" && guest.roomOfferStatus !== "ACCEPTED")
  ) {
    return null;
  }

  if (guest.roomOfferStatus !== "ACCEPTED") {
    return null;
  }

  if (
    guest.wantsFridayNight &&
    guest.wantsSaturdayNight &&
    guest.wantsSundayNight
  ) {
    return "FULL_WEEKEND";
  }

  return "SELECTED_NIGHTS";
}

function formatNightsSummary(guest: Guest) {
  if (guest.roomOfferStatus === "REJECTED") {
    return "Declined room offer";
  }

  if (guest.roomOfferStatus === "OFFERED") {
    return "Response needed";
  }

  if (guest.roomOfferStatus !== "ACCEPTED") {
    return null;
  }

  if (
    guest.wantsFridayNight &&
    guest.wantsSaturdayNight &&
    guest.wantsSundayNight
  ) {
    return "Whole weekend (Friday to Monday)";
  }

  const nights = [
    guest.wantsFridayNight ? "Friday night" : null,
    guest.wantsSaturdayNight ? "Saturday night" : null,
    guest.wantsSundayNight ? "Sunday night" : null,
  ].filter(Boolean);

  return nights.length > 0 ? nights.join(", ") : "Accepted room offer";
}

export default function GuestRsvpFlow() {
  const [authStep, setAuthStep] = useState<"identify" | "auth">("identify");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [passwordIsSet, setPasswordIsSet] = useState<boolean | null>(null);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [isEditingSubmitted, setIsEditingSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [primaryChoice, setPrimaryChoice] = useState<"ACCEPTED" | "DECLINED">("ACCEPTED");
  const [secondaryChoice, setSecondaryChoice] = useState<"ACCEPTED" | "DECLINED">("ACCEPTED");
  const [bringingPlusOne, setBringingPlusOne] = useState<boolean>(false);
  const [plusOneName, setPlusOneName] = useState("");
  const [bringingChildren, setBringingChildren] = useState<boolean>(false);
  const [children, setChildren] = useState<Child[]>([]);
  const [roomDecision, setRoomDecision] = useState<RoomDecision | null>(null);
  const [wantsFridayNight, setWantsFridayNight] = useState(false);
  const [wantsSaturdayNight, setWantsSaturdayNight] = useState(false);
  const [wantsSundayNight, setWantsSundayNight] = useState(false);

  const inviteeSummary = useMemo(() => {
    if (!guest) return [];

    const summary: InviteeSummaryItem[] = [
      {
        name: guest.primaryGuestName,
        status: guest.primaryAcceptanceStatus,
      },
    ];

    if (guest.secondaryGuestName && guest.secondaryAcceptanceStatus) {
      summary.push({
        name: guest.secondaryGuestName,
        status: guest.secondaryAcceptanceStatus,
        isPlusOne: guest.userType === "SINGLE_WITH_PLUS_ONE",
      });
    }

    return summary;
  }, [guest]);

  const qualifiesForRoomOffer = useMemo(() => {
    if (!guest) return false;

    if (guest.userType === "COUPLE") {
      return primaryChoice === "ACCEPTED" || secondaryChoice === "ACCEPTED";
    }

    return primaryChoice === "ACCEPTED";
  }, [guest, primaryChoice, secondaryChoice]);

  const hasAcceptedGuest = useMemo(() => {
    const statuses: Array<"ACCEPTED" | "DECLINED"> = [primaryChoice];
    if (guest?.userType === "COUPLE") statuses.push(secondaryChoice);
    if (
      guest?.userType === "SINGLE_WITH_PLUS_ONE" &&
      primaryChoice === "ACCEPTED" &&
      bringingPlusOne
    ) {
      statuses.push("ACCEPTED");
    }
    return statuses.includes("ACCEPTED");
  }, [guest?.userType, primaryChoice, secondaryChoice, bringingPlusOne]);

  const hasActiveRoomOffer = Boolean(
    guest?.room &&
      guest.roomId &&
      (guest.roomOfferStatus === "OFFERED" || guest.roomOfferStatus === "ACCEPTED"),
  );
  const needsRoomResponse = Boolean(
    guest?.room && guest.roomId && guest.roomOfferStatus === "OFFERED",
  );
  const willReleaseRoomOnDecline = hasActiveRoomOffer && !qualifiesForRoomOffer;

  const isAuthenticated = Boolean(guest);
  const isSubmitted = Boolean(guest?.respondedAt);
  const isClosed = isRsvpClosed();
  const showSubmittedSummary = isSubmitted && (!isEditingSubmitted || isClosed);
  const showForm = isAuthenticated && !showSubmittedSummary && !isClosed;
  const shouldShowChildrenSection = showForm && hasAcceptedGuest;
  const shouldShowRoomSection =
    showForm && qualifiesForRoomOffer && hasActiveRoomOffer;
  const shouldShowFinalizeSection = showForm;
  const roomNightsSelected =
    wantsFridayNight || wantsSaturdayNight || wantsSundayNight;

  async function loadCurrentGuest() {
    const response = await fetch("/api/rsvp/me");
    if (!response.ok) return null;
    const data = (await response.json()) as { guest: Guest };
    return data.guest;
  }

  function hydrateFromGuest(currentGuest: Guest) {
    setGuest(currentGuest);
    setUsername(currentGuest.username);
    setPrimaryChoice(
      currentGuest.primaryAcceptanceStatus === "DECLINED" ? "DECLINED" : "ACCEPTED",
    );

    const hasStoredSecondGuest = Boolean(currentGuest.secondaryGuestName);
    setBringingPlusOne(
      currentGuest.userType === "SINGLE_WITH_PLUS_ONE" &&
        currentGuest.primaryAcceptanceStatus !== "DECLINED" &&
        hasStoredSecondGuest,
    );
    setPlusOneName(currentGuest.secondaryGuestName ?? "");
    setSecondaryChoice(
      currentGuest.secondaryAcceptanceStatus === "DECLINED" ? "DECLINED" : "ACCEPTED",
    );
    setBringingChildren(Boolean(currentGuest.bringingChildren));
    setChildren(
      currentGuest.children.map((child) => ({
        id: child.id,
        name: child.name,
        age: String(child.age),
        dietaryPreferences: child.dietaryPreferences ?? "",
      })),
    );

    const nextRoomDecision = deriveRoomDecision(currentGuest);
    setRoomDecision(nextRoomDecision);
    setWantsFridayNight(Boolean(currentGuest.wantsFridayNight));
    setWantsSaturdayNight(Boolean(currentGuest.wantsSaturdayNight));
    setWantsSundayNight(Boolean(currentGuest.wantsSundayNight));
  }

  useEffect(() => {
    loadCurrentGuest()
      .then((currentGuest) => {
        if (!currentGuest) return;
        hydrateFromGuest(currentGuest);
        setIsEditingSubmitted(false);
      })
      .catch(() => undefined);
  }, []);

  function handlePrimaryDecline() {
    setPrimaryChoice("DECLINED");
    // A plus one can only come with the primary guest.
    setBringingPlusOne(false);
    setPlusOneName("");
  }

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/rsvp/auth/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });

      if (!response.ok) {
        setError(
          response.status === 429
            ? "Too many attempts. Please wait 15 minutes and try again."
            : "We couldn't find that username. Please check your invitation details.",
        );
        return;
      }

      const data = (await response.json()) as { passwordIsSet: boolean };
      setPasswordIsSet(data.passwordIsSet);
      setPassword("");
      setAuthStep("auth");
    } catch {
      setError("Could not start RSVP. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const endpoint = passwordIsSet ? "/api/rsvp/auth/login" : "/api/rsvp/auth/setup";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
          ...(passwordIsSet ? {} : { inviteCode }),
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(
          passwordIsSet && response.status !== 429
            ? "Login failed. Please check your password."
            : (data?.error ?? "Could not set your password."),
        );
        return;
      }

      const currentGuest = await loadCurrentGuest();
      if (!currentGuest) {
        setError("Logged in, but could not load your invitation.");
        return;
      }

      hydrateFromGuest(currentGuest);
      setIsEditingSubmitted(false);
    } catch {
      setError("Authentication failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleFinalize() {
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      if (!guest) {
        setError("Please log in first.");
        return;
      }

      if (guest.userType === "SINGLE_WITH_PLUS_ONE" && bringingPlusOne && !plusOneName.trim()) {
        setError("Please provide the name of your plus one.");
        return;
      }

      if (hasAcceptedGuest && bringingChildren && children.length === 0) {
        setError("Please add at least one child or select no children.");
        return;
      }

      if (
        hasAcceptedGuest &&
        bringingChildren &&
        children.some((child) => !child.name.trim() || !isValidChildAge(child.age))
      ) {
        setError("Please give each child's name and their age in whole years, from 0 to 17.");
        return;
      }

      if (shouldShowRoomSection && !roomDecision) {
        setError("Please choose whether you want the offered room.");
        return;
      }

      if (
        shouldShowRoomSection &&
        roomDecision === "SELECTED_NIGHTS" &&
        !roomNightsSelected
      ) {
        setError("Please select at least one night for the room.");
        return;
      }

      const response = await fetch("/api/rsvp/me/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryAcceptanceStatus: primaryChoice,
          bringingPlusOne: guest.userType === "SINGLE_WITH_PLUS_ONE" ? bringingPlusOne : undefined,
          secondaryGuestName:
            guest.userType === "SINGLE_WITH_PLUS_ONE" && bringingPlusOne
              ? plusOneName
              : guest.userType === "COUPLE"
                ? guest.secondaryGuestName
                : null,
          secondaryAcceptanceStatus:
            guest.userType === "COUPLE" ||
            (guest.userType === "SINGLE_WITH_PLUS_ONE" && bringingPlusOne)
              ? guest.userType === "SINGLE_WITH_PLUS_ONE"
                ? "ACCEPTED"
                : secondaryChoice
              : null,
          bringingChildren: hasAcceptedGuest ? bringingChildren : undefined,
          children:
            hasAcceptedGuest && bringingChildren
              ? children.map((child) => ({
                  name: child.name.trim(),
                  age: Number(child.age),
                  dietaryPreferences: child.dietaryPreferences.trim() || null,
                }))
              : [],
          roomDecision: shouldShowRoomSection ? roomDecision : undefined,
          nights:
            shouldShowRoomSection && roomDecision === "SELECTED_NIGHTS"
              ? {
                  friday: wantsFridayNight,
                  saturday: wantsSaturdayNight,
                  sunday: wantsSundayNight,
                }
              : undefined,
        }),
      });
      const data = (await response.json()) as { error?: string; guest?: Guest };

      if (!response.ok) {
        setError(data.error ?? "Could not finalize RSVP.");
        return;
      }

      if (data.guest) {
        hydrateFromGuest(data.guest);
      }
      setSuccess("RSVP complete. Thank you!");
      setIsEditingSubmitted(false);
    } catch {
      setError("Could not finalize RSVP.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout() {
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      await fetch("/api/rsvp/auth/logout", { method: "POST" });
      setGuest(null);
      setAuthStep("identify");
      setPassword("");
      setInviteCode("");
      setPasswordIsSet(null);
      setBringingPlusOne(false);
      setPlusOneName("");
      setBringingChildren(false);
      setChildren([]);
      setRoomDecision(null);
      setWantsFridayNight(false);
      setWantsSaturdayNight(false);
      setWantsSundayNight(false);
      setIsEditingSubmitted(false);
      setSuccess("Logged out. You can sign in with another invitation.");
    } catch {
      setError("Could not log out. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function formatAcceptanceStatus(status: AcceptanceStatus) {
    if (status === "ACCEPTED") return "Happily accepts";
    if (status === "DECLINED") return "Regretfully declines";
    return "Pending";
  }

  function handleEditRsvp() {
    setError("");
    setSuccess("");
    setIsEditingSubmitted(true);
  }

  function addChild() {
    setChildren((current) => [
      ...current,
      { name: "", age: "", dietaryPreferences: "" },
    ]);
  }

  function removeChild(index: number) {
    setChildren((current) => current.filter((_, childIndex) => childIndex !== index));
  }

  function updateChild(index: number, updates: Partial<Child>) {
    setChildren((current) =>
      current.map((child, childIndex) =>
        childIndex === index ? { ...child, ...updates } : child,
      ),
    );
  }

  const nightsSummary = guest ? formatNightsSummary(guest) : null;

  return (
    <div className="w-full max-w-3xl rounded-xl border border-white/20 bg-white/10 p-6 sm:p-8 text-left text-white">
      {guest ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/20 bg-[#0f1724]/60 px-4 py-3">
          <p className="text-sm text-white/85">
            Logged in as <span className="font-medium text-white">{guest.username}</span>
          </p>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isSubmitting}
            className="rounded-md border border-white/30 px-3 py-1.5 text-sm text-white/90 hover:bg-white/10 disabled:opacity-50"
          >
            Logout
          </button>
        </div>
      ) : null}

      {!isAuthenticated && authStep === "identify" ? (
        <form onSubmit={handleLookup} className="space-y-4">
          <h2 className="text-2xl font-serif italic">Start your RSVP</h2>
          <label className="block text-sm text-white/90" htmlFor="username">
            Username from your invitation
          </label>
          <input
            id="username"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
            required
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md border border-white/30 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/40 disabled:opacity-50"
          >
            {isSubmitting ? "Checking..." : "Continue"}
          </button>
        </form>
      ) : null}

      {!isAuthenticated && authStep === "auth" ? (
        <form onSubmit={handleAuth} className="space-y-4">
          <h2 className="text-2xl font-serif italic">
            {passwordIsSet ? "Log in to RSVP" : "Set your RSVP password"}
          </h2>
          {!passwordIsSet ? (
            <>
              <label className="block text-sm text-white/90" htmlFor="invite-code">
                Invite code from your invitation
              </label>
              <input
                id="invite-code"
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={32}
                className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                required
              />
            </>
          ) : null}
          <label className="block text-sm text-white/90" htmlFor="guest-password">
            Password
          </label>
          <input
            id="guest-password"
            type="password"
            autoComplete={passwordIsSet ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
            minLength={passwordIsSet ? 1 : 8}
            required
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md border border-white/30 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/40 disabled:opacity-50"
          >
            {isSubmitting
              ? passwordIsSet
                ? "Logging in..."
                : "Saving..."
              : passwordIsSet
                ? "Log in"
                : "Set password"}
          </button>
        </form>
      ) : null}

      {showSubmittedSummary && guest ? (
        <div className="mt-4 space-y-6">
          <h2 className="text-2xl font-serif italic">Your submitted RSVP</h2>
          <div className="space-y-4 rounded-md border border-white/20 bg-[#0f1724]/50 p-4">
            <div>
              <p className="text-sm uppercase tracking-wide text-white/60">Invite summary</p>
              <div className="mt-2 space-y-2">
                {inviteeSummary.map((invitee) => (
                  <div
                    key={invitee.name}
                    className="flex items-center justify-between rounded-sm border border-white/10 px-3 py-2 text-sm"
                  >
                    <span>{invitee.name}</span>
                    <span className="text-white/80">
                      {invitee.isPlusOne
                        ? "Plus one"
                        : formatAcceptanceStatus(invitee.status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm uppercase tracking-wide text-white/60">Children</p>
              {guest.bringingChildren ? (
                guest.children.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {guest.children.map((child) => (
                      <div
                        key={child.id}
                        className="rounded-sm border border-white/10 px-3 py-2 text-sm"
                      >
                        <p className="font-medium">{child.name}</p>
                        <p className="text-white/80">Age: {child.age}</p>
                        {child.dietaryPreferences ? (
                          <p className="text-white/80">Dietary: {child.dietaryPreferences}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-white/80">Children will attend.</p>
                )
              ) : (
                <p className="mt-2 text-sm text-white/80">No children attending.</p>
              )}
            </div>
            {nightsSummary || guest.room ? (
              <div>
                <p className="text-sm uppercase tracking-wide text-white/60">Accommodation</p>
                {guest.room &&
                (guest.roomOfferStatus === "ACCEPTED" ||
                  guest.roomOfferStatus === "OFFERED") ? (
                  <div className="mt-2 space-y-1 text-sm text-white/80">
                    <p className="font-medium text-white">{guest.room.name}</p>
                    {nightsSummary ? <p>{nightsSummary}</p> : null}
                  </div>
                ) : nightsSummary ? (
                  <p className="mt-2 text-sm text-white/80">{nightsSummary}</p>
                ) : null}
              </div>
            ) : null}
          </div>
          {needsRoomResponse && !isClosed ? (
            <div className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              <p>
                We&apos;ve reserved a room for you at Logie. Please let us know whether you&apos;d
                like it.
              </p>
              <button
                type="button"
                onClick={handleEditRsvp}
                disabled={isSubmitting}
                className="mt-3 rounded-md border border-amber-200/50 bg-amber-200/15 px-4 py-2 font-medium text-amber-50 transition hover:bg-amber-200/25 disabled:opacity-50"
              >
                Respond to room offer
              </button>
            </div>
          ) : null}
          {!isClosed ? (
            <button
              type="button"
              onClick={handleEditRsvp}
              disabled={isSubmitting}
              className="rounded-md border border-white/30 px-4 py-2 text-sm text-white/90 hover:bg-white/10 disabled:opacity-50"
            >
              Edit my RSVP
            </button>
          ) : null}
        </div>
      ) : null}

      {isAuthenticated && isClosed ? (
        <p className="mt-6 text-white/85">{RSVP_CLOSED_MESSAGE}</p>
      ) : null}

      {showForm && guest ? (
        <div className="mt-4 space-y-6">
          <h2 className="text-2xl font-serif italic">Your invitation</h2>

          <div className="space-y-3">
            <p className="font-medium">{guest.primaryGuestName}</p>
            <div className="flex gap-4 text-sm">
              <label><input type="radio" checked={primaryChoice === "ACCEPTED"} onChange={() => setPrimaryChoice("ACCEPTED")} /> Happily accepts</label>
              <label><input type="radio" checked={primaryChoice === "DECLINED"} onChange={handlePrimaryDecline} /> Regretfully declines</label>
            </div>
          </div>

          {guest.userType === "COUPLE" && guest.secondaryGuestName ? (
            <div className="space-y-3">
              <p className="font-medium">{guest.secondaryGuestName}</p>
              <div className="flex gap-4 text-sm">
                <label><input type="radio" checked={secondaryChoice === "ACCEPTED"} onChange={() => setSecondaryChoice("ACCEPTED")} /> Happily accepts</label>
                <label><input type="radio" checked={secondaryChoice === "DECLINED"} onChange={() => setSecondaryChoice("DECLINED")} /> Regretfully declines</label>
              </div>
            </div>
          ) : null}

          {guest.userType === "SINGLE_WITH_PLUS_ONE" ? (
            <div className="space-y-3">
              <p className="font-medium">Will you bring a plus one?</p>
              <div className="flex gap-4 text-sm">
                <label><input type="radio" checked={bringingPlusOne} onChange={() => setBringingPlusOne(true)} disabled={primaryChoice === "DECLINED"} /> Yes</label>
                <label><input type="radio" checked={!bringingPlusOne} onChange={() => setBringingPlusOne(false)} /> No</label>
              </div>
              {primaryChoice === "DECLINED" ? (
                <p className="text-sm text-white/75">
                  Plus one is only available when the primary guest accepts.
                </p>
              ) : null}
              {bringingPlusOne ? (
                <div className="space-y-3">
                  <input
                    value={plusOneName}
                    onChange={(event) => setPlusOneName(event.target.value)}
                    placeholder="Plus one full name"
                    className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                    required
                  />
                </div>
              ) : null}
            </div>
          ) : null}

        </div>
      ) : null}

      {shouldShowChildrenSection ? (
        <div className="mt-10 space-y-6 border-t border-white/10 pt-8">
          <h2 className="text-2xl font-serif italic">Are you bringing children?</h2>
          <div className="flex gap-4 text-sm">
            <label><input type="radio" checked={bringingChildren} onChange={() => setBringingChildren(true)} /> Yes</label>
            <label><input type="radio" checked={!bringingChildren} onChange={() => setBringingChildren(false)} /> No</label>
          </div>

          {bringingChildren ? (
            <div className="space-y-4">
              {children.map((child, index) => (
                <div key={`${child.id ?? "new"}-${index}`} className="rounded-md border border-white/15 p-4 space-y-3">
                  <input
                    value={child.name}
                    onChange={(event) => updateChild(index, { name: event.target.value })}
                    placeholder="Child name"
                    className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                    required
                  />
                  <input
                    type="number"
                    min={0}
                    max={17}
                    value={child.age}
                    onChange={(event) => updateChild(index, { age: event.target.value })}
                    placeholder="Age"
                    className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                    required
                  />
                  <input
                    value={child.dietaryPreferences}
                    onChange={(event) =>
                      updateChild(index, { dietaryPreferences: event.target.value })
                    }
                    placeholder="Dietary preferences (optional)"
                    className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                  />
                  <button
                    type="button"
                    onClick={() => removeChild(index)}
                    className="text-sm text-rose-200 underline"
                  >
                    Remove child
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addChild}
                className="rounded-md border border-white/30 px-3 py-2 text-sm"
              >
                Add child
              </button>
            </div>
          ) : null}

        </div>
      ) : null}

      {shouldShowRoomSection && guest?.room ? (
        <div className="mt-10 space-y-6 border-t border-white/10 pt-8">
          <h2 className="text-2xl font-serif italic">Your room at Logie</h2>
          <p className="text-white/85">
            We&apos;ve reserved a room for you at the house. Please let us know if you&apos;d like it.{" "}
            <a
              href="https://www.logiecountryhouse.co.uk/logie-country-house-floor-plans/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-rose-200 underline underline-offset-2 hover:text-rose-100"
            >
              View the Logie floor plans
            </a>
            .
          </p>
          <div className="rounded-md border border-white/15 bg-[#0f1724]/50 p-4 space-y-1 text-sm">
            <p className="text-lg font-medium text-white">{guest.room.name}</p>
            <p className="text-white/80">
              {guest.room.floor === 0 ? "Ground floor" : `Floor ${guest.room.floor}`}
            </p>
            <p className="text-white/80">{guest.room.bedType}</p>
            <p className="text-white/80">
              {guest.room.hasEnsuiteBathroom ? "Ensuite bathroom" : "Shared bathroom"}
            </p>
            {guest.room.allowsCampBedsForChildren ? (
              <p className="text-white/80">Camp beds available for children</p>
            ) : null}
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="roomDecision"
                className="mt-1"
                checked={roomDecision === "FULL_WEEKEND"}
                onChange={() => setRoomDecision("FULL_WEEKEND")}
              />
              <span>I want the room for the whole weekend (Friday to Monday)</span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="roomDecision"
                className="mt-1"
                checked={roomDecision === "SELECTED_NIGHTS"}
                onChange={() => setRoomDecision("SELECTED_NIGHTS")}
              />
              <span>I want the room but only for certain nights</span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="roomDecision"
                className="mt-1"
                checked={roomDecision === "DECLINED"}
                onChange={() => setRoomDecision("DECLINED")}
              />
              <span>I don&apos;t want the room</span>
            </label>
          </div>

          {roomDecision === "SELECTED_NIGHTS" ? (
            <div className="space-y-3 rounded-md border border-white/15 p-4 text-sm">
              <p className="text-white/85">Which nights would you like?</p>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={wantsFridayNight}
                  onChange={(event) => setWantsFridayNight(event.target.checked)}
                />
                Friday night
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={wantsSaturdayNight}
                  onChange={(event) => setWantsSaturdayNight(event.target.checked)}
                />
                Saturday night
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={wantsSundayNight}
                  onChange={(event) => setWantsSundayNight(event.target.checked)}
                />
                Sunday night
              </label>
            </div>
          ) : null}
        </div>
      ) : null}

      {shouldShowFinalizeSection ? (
        <div className="mt-10 space-y-4 border-t border-white/10 pt-8">
          <h2 className="text-2xl font-serif italic">Finalize your RSVP</h2>
          <p className="text-white/85">
            {hasAcceptedGuest
              ? `Everything looks good: submit when you're ready. If anything changes, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`
              : `We're sorry you won't be able to join us. If you change your mind, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`}
          </p>
          {willReleaseRoomOnDecline ? (
            <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              Completing this RSVP will release your reserved room so we can offer it to someone
              else. You won&apos;t be able to reclaim it from this page afterward.
            </p>
          ) : null}
          {shouldShowRoomSection && !roomDecision ? (
            <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              Choose whether you want the offered room above before completing your RSVP.
            </p>
          ) : null}
          {shouldShowRoomSection && roomDecision === "DECLINED" ? (
            <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              Declining this room will release it so we can offer it to someone else.
              You won&apos;t be able to reclaim it from this page afterward.
            </p>
          ) : null}
          {shouldShowRoomSection &&
          roomDecision === "SELECTED_NIGHTS" &&
          !roomNightsSelected ? (
            <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              Select at least one night above so we know when you need the room.
              You can&apos;t complete your RSVP until a night is chosen.
            </p>
          ) : null}
          <button
            type="button"
            onClick={handleFinalize}
            disabled={
              isSubmitting ||
              (shouldShowRoomSection && !roomDecision) ||
              (shouldShowRoomSection &&
                roomDecision === "SELECTED_NIGHTS" &&
                !roomNightsSelected)
            }
            className="rounded-md border border-white/30 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/40 disabled:opacity-50"
          >
            {isSubmitting ? "Submitting..." : "Complete RSVP"}
          </button>
        </div>
      ) : null}

      {error ? <p className="mt-5 text-sm text-rose-300">{error}</p> : null}
      {success ? <p className="mt-5 text-sm text-emerald-300">{success}</p> : null}
    </div>
  );
}
