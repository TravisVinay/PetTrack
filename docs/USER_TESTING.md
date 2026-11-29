# User testing round (task 018)

Goal: put PetTrack in front of **3–5 real pet-owning households** for **several days** and write
down what confused them. Findings below feed new tasks (`/add-task`) and the portfolio write-up.

- Test window: _start date_ – _end date_
- App: _production URL_ (deployed from `main`, commit _hash_)

## Who to recruit

- 3–5 households; ideally at least two with **two or more people** sharing care (live sync and
  invites only show their value then)
- A mix of dogs and cats, and at least one pet on a **medication**
- People who will actually use their phone for this for 4–7 days

## Invite message (copy and adapt)

> Hi! I'm building PetTrack, a small app for households to keep track of pet care together —
> feeding, walks, meds and vet visits, plus a "something's wrong?" checker. Would you use it
> for your pet(s) for about a week and tell me what was confusing? It takes a minute a day.
>
> It's a class project. What I'll see: what you log in the app (your pets' names and care
> logs) so I can count how much it was used. I won't share it. You can delete your pets any
> time, and I'll delete your household after the test if you ask.
>
> Open _URL_ on your phone, sign in with your email, and "Add to Home Screen". Then invite
> whoever else feeds your pet from Settings.

## First session (15 minutes, watch them if you can)

Ask them to think aloud. Don't help unless they're stuck for more than a minute; note where.

1. Sign in, create the household, add your pet (with a photo).
2. Invite another person in your home from **Settings**.
3. On **Today**, tick off this morning's feeding. Undo it, then tick it again.
4. Add a medication your pet takes (or a made-up one) and mark a dose as given.
5. Save your vet clinic on **Health**, then add the next vet visit.
6. **Pretend** scenario (say clearly it's practice): "Your dog has vomited twice today and is
   eating less." Run **Something's wrong?** and read the result aloud. What would you do next?
7. Pretend scenario 2: "Your cat ate part of a lily." What does the app tell you to do?

Note for each step: did they finish, how long, where did they hesitate, what did they say.

## During the week

- Ask them to log care as it happens, from both people's phones.
- One mid-week check-in message: "Anything annoying or confusing so far?"

## Debrief questions (end of the week)

1. What did you use it for most? What did you stop using, and why?
2. Was anything confusing or slow? Show me.
3. Did the other person in your home use it? What happened when you both did?
4. When the symptom check gave its answer, did you trust it? Was anything worrying or unclear?
5. Would you keep using it? What would make you?
6. If you could change one thing, what would it be?

## Usage numbers

Run in the Supabase SQL editor (hosted project) after the window. Replace the dates.

```sql
select
  h.name as household,
  (select count(*) from household_members m where m.household_id = h.id) as members,
  (select count(*) from care_logs l
     where l.household_id = h.id and l.logged_at between '2026-12-01' and '2026-12-08') as care_logs,
  (select count(distinct l.logged_by) from care_logs l
     where l.household_id = h.id and l.logged_at between '2026-12-01' and '2026-12-08') as people_logging,
  (select count(distinct (l.logged_at at time zone 'UTC')::date) from care_logs l
     where l.household_id = h.id and l.logged_at between '2026-12-01' and '2026-12-08') as active_days,
  (select count(*) from medication_doses d
     where d.household_id = h.id and d.given_at between '2026-12-01' and '2026-12-08') as doses_given,
  (select count(*) from appointments a
     where a.household_id = h.id and a.created_at between '2026-12-01' and '2026-12-08') as appointments_added,
  (select count(*) from symptom_checks s
     where s.household_id = h.id and s.created_at between '2026-12-01' and '2026-12-08') as symptom_checks
from public.households h
order by care_logs desc;
```

## Findings

### Households

| Household | People | Pets | Days used | Care logs | Notes |
|---|---|---|---|---|---|
| A | | | | | |
| B | | | | | |
| C | | | | | |

### First-session results

| Step | Finished (x of n) | Where people got stuck |
|---|---|---|
| 1. Sign in, household, pet | | |
| 2. Invite | | |
| 3. Feeding + undo | | |
| 4. Medication + dose | | |
| 5. Clinic + vet visit | | |
| 6. Symptom check (vomiting) | | |
| 7. Symptom check (lily) | | |

### Issues

Severity: **high** (blocks a task or could mislead about a pet's health), **medium** (slows
people down or confuses), **low** (polish).

| # | Issue | Seen by | Severity | New task |
|---|---|---|---|---|
| 1 | | | | |

### Quotes

> _"…"_ — household A

### Top changes to make

1. _…_ → task _NNN_
2. _…_ → task _NNN_
3. _…_ → task _NNN_
