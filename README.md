## Wedding Site

Next.js App Router site with a private admin RSVP MVP:
- `/admin/login`: password login
- `/admin`: manage RSVP users and see who has each room
- `/admin/rsvps/[id]`: see an individual RSVP user's answers, edit their details, reset their password or send their confirmation email again
- Postgres + Prisma persistence

## Environment Variables

Copy `.env.example` to `.env.local` and set values:

```bash
cp .env.example .env.local
```

Required values:
- `DB_DATABASE_URL`: Postgres connection string
- `ADMIN_PASSWORD`: admin page password
- `ADMIN_SESSION_SECRET`: long random secret used to sign admin session cookies
- `GUEST_SESSION_SECRET`: long random secret used to sign guest RSVP session cookies
- `RSVP_FLOW_ENABLED`: set to `true` to enable the public RSVP flow at `/rsvp`
- `RESEND_API_KEY`: optional; sends guests RSVP confirmations and password reset links. Leave it unset locally so nobody gets emailed

## Local Development

### Option A: Docker + Makefile (recommended)

1) Start Postgres:

```bash
make db-up POSTGRES_PASSWORD='replace-with-a-strong-password'
```

2) Copy env and set secrets:

```bash
cp .env.example .env.local
```

Set `DB_DATABASE_URL` in `.env.local` to:

```env
DB_DATABASE_URL="postgresql://wedding_user:choose-a-strong-password@localhost:5432/wedding_site?schema=public"
```

3) Apply migrations and generate client:

```bash
npm run db:migrate:dev
npm run db:generate
```

4) Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then go to `/admin/login`.

Useful database make commands:

```bash
make db-up
make db-down
make db-start
make db-stop
make db-logs
make db-shell
make db-reset
```

### Option B: Manual Docker command

1) Start Postgres locally (Docker example):

```bash
docker run --name wedding-postgres \
  -e POSTGRES_USER=wedding_user \
  -e POSTGRES_PASSWORD=choose-a-strong-password \
  -e POSTGRES_DB=wedding_site \
  -p 5432:5432 \
  -v wedding_postgres_data:/var/lib/postgresql/data \
  -d postgres:16
```

2) Apply Prisma migrations:

```bash
npm run db:migrate:dev
```

3) Generate Prisma client (usually automatic after migrate):

```bash
npm run db:generate
```

4) Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then go to `/admin/login`.

If needed, view container logs:

```bash
docker logs wedding-postgres
```

To remove container and volume:

```bash
docker rm -f wedding-postgres
docker volume rm wedding_postgres_data
```

## Code Layout

- `lib/`: the RSVP rules, with no database or UI code where possible. Tests are in `tests/`.
  - `rsvp-submission.ts`: checks a guest's answers and works out what to save
  - `admin-rsvp.ts`: the same for admin edits
  - `rooms.ts`: the bedrooms at Logie, with their details, photos and assignment limits
  - `room-offer.ts`: offering, accepting and releasing rooms
  - `rsvp-form.ts`: the guest form's steps, state and checks
  - `rsvp-answers.ts`: how a household's answers are worded, on the site and in emails
  - `email.ts`: sending email through Resend, and the shared layout
  - `rsvp-email.ts`: the RSVP confirmation email
  - `password-reset.ts`: the password reset email, and checking its link
  - `dietary.ts`: dietary options, and the age up to which we ask if a child needs a meal
  - `catering.ts`: admin meal and dietary totals
  - `rsvp-summary.ts`: admin headcounts
  - `rsvp-list-view.ts`: the admin RSVP list's filter and sort, as kept in the URL
  - `rsvp-types.ts`: shared types, based on the Prisma schema
- `app/api/`: routes that check access, call the rules and save the result
- `components/rsvp/`: guest login, form and summary
- `components/ui/`: shared inputs and buttons

## Database Model

`RsvpGuest`:
- `id` (cuid primary key)
- `username` (unique, stored in lowercase)
- `userType` (`SINGLE`, `COUPLE`, `SINGLE_WITH_PLUS_ONE`, `THREE_ADULTS`)
- `primaryGuestName` (required)
- `secondaryGuestName` (nullable, the partner, plus one or second of three adults)
- `tertiaryGuestName` (nullable, only for `THREE_ADULTS`)
- `email` (nullable; guests must give one unless nobody in the household is coming)
- `primaryDietary` / `secondaryDietary` / `tertiaryDietary` (lists of `VEGETARIAN`, `VEGAN`, `GLUTEN_FREE`, `LACTOSE_INTOLERANT`)
- `primaryDietaryNotes` / `secondaryDietaryNotes` / `tertiaryDietaryNotes` (nullable, allergies and anything else)
- `dietaryAnswered` (boolean; `false` means we never asked, so blank needs don't mean "none")
- `acceptanceStatus` (`PENDING`, `ACCEPTED`, `DECLINED`)
- `roomOfferStatus` (`NONE`, `OFFERED`, `ACCEPTED`, `REJECTED`)
- `roomId` (nullable room assignment, an ID from `lib/rooms.ts`; null means own accommodation)
- `lastRejectedRoomId` (nullable, the last room they turned down)
- `wantsFridayNight` / `wantsSaturdayNight` / `wantsSundayNight` (nullable booleans; set when a room offer is accepted)
- `createdAt`, `updatedAt`

`RsvpChild`:
- `name`, `age` (at the wedding)
- `dietary` / `dietaryPreferences` (as for adults, with `dietaryPreferences` holding the notes)
- `needsMeal` (nullable; guests are asked for ages 0 to 3, and older children always get one)

`RateLimit`: login and password reset attempt counters per action and client IP, or per guest for reset emails (15 minute window). Client IPs come from `x-real-ip` / `x-forwarded-for`, which Vercel sets; another host's proxy must overwrite them.

### Password resets
Guests can ask for a reset link by username from the login form.
- The link goes to the `email` on their RSVP, lasts an hour and stops working once the password changes.
- With no email on file, they're asked to email or text us. Reset their password from their admin page, and they can choose a new one the next time they log in.
- Links are signed with `GUEST_SESSION_SECRET`, so changing it cancels them.

### Rooms
The bedrooms are fixed, so they live in `lib/rooms.ts` and only assignments are in the database.
- Changing a room's details or limit needs a deploy.
- To add a photo, put it in `public/images/rooms/` and add it to the room's `photos`.
- Don't change or remove a room ID that guests are assigned to.

### Room assignment behavior
- Room assignment capacity is enforced by `assignmentLimit`.
- Capacity is counted by RSVP record count (not per-person headcount).
- Guests with an active room assignment see the offer during RSVP after they accept attendance:
  - Couples / three adults: shown if at least one guest accepts
  - Single / plus-one: shown only if the primary guest accepts
- Guests can accept the whole weekend (Fri–Mon), selected nights, or decline the room.
- Guests offered a room that another RSVP has also been offered or accepted are told it's shared, and see the names of everyone in the other RSVPs who hasn't declined, including children.
- If a room offer is rejected (guest declines the room, or RSVPs no while assigned):
  - RSVP `roomOfferStatus` becomes `REJECTED`
  - `lastRejectedRoomId` stores which room was rejected
  - Night preferences are cleared
  - `roomId` is cleared so the room can be reassigned
- Re-assigning a room from admin resets the offer to `OFFERED` and clears night preferences.
- RSVP list shows assigned room name (with nights when accepted), or `Own accommodation` when no room is assigned. It can be filtered and sorted by household status, and the URL keeps the selection.

## Deploying to Vercel

1) Add Neon from the project's Storage tab in Vercel, with the env var prefix `DB_`. It sets:
   - `DB_DATABASE_URL`: pooled connection, used by the app
   - `DB_DATABASE_URL_UNPOOLED`: direct connection, used by Prisma migrations
2) Set the remaining Vercel project env vars:
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET`
   - `GUEST_SESSION_SECRET`
   - `RSVP_FLOW_ENABLED`
3) To send RSVP confirmations and password reset links, add Resend from the Vercel Marketplace, which sets `RESEND_API_KEY`. Limit it to Production so previews don't email guests. Then:
   - Verify `romanweir.wedding` in Resend. The DNS records go in Cloudflare.
   - Forward `hello@romanweir.wedding` to a real inbox with Cloudflare Email Routing, because guests' replies go there.
4) Deploy. The build command in `vercel.json` generates the Prisma client and applies migrations before building. It overrides the Build Command in the Vercel dashboard.

## Useful Commands

```bash
npm test
npm run lint
npm run build
npm run db:migrate:dev
npm run db:migrate:deploy
npm run db:generate
make db-up
make db-down
make db-logs
```
