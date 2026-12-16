# PetTrack demo video script

This file is the script for the demo video. `node demo/build.mjs` reads it to make the
voiceover, the captions and the on-screen titles, then records each scene in the app.

Format, so the build can read it:

- `## scene-id | Title | Subtitle` starts a scene. The title and subtitle appear on screen
  next to the phone. The scene id matches a recording in `demo/record.mjs`.
- Each `- ` line is one caption and one spoken line, in order.
- `caption || spoken` shows the left side as the caption and speaks the right side
  (for URLs and names the voice would misread).

Target length: 60–120 seconds.

## intro | PetTrack | Shared pet care, one tap at a time
- This is PetTrack, a shared pet care tracker I built in five weeks.
- In most homes, pet care is shared, and the same questions come up every day.
- Did anyone feed the dog? Were the pills given? When is the vet visit?

## today | Today, at a glance | What's done, what's left, and who did it
- The Today view answers those at a glance.
- It shows which feedings are done and who did them, plus reminders for meds, vet visits and overdue baths.
- Further down are today's medication doses and the next vet visit, with the clinic one tap away.

## sync | Shared, live | Everyone in the household sees the same thing
- Everyone in the household shares one record that updates live.
- When Sam taps Dinner on one phone, it appears on Alex's phone right away, with who did it and when.

## meds | Medications | One tap marks a dose as given
- Medications have schedules, and one tap marks a dose as given.
- So nobody doubles up on a dose, or forgets one.

## pet | Every pet's story | History and a weight chart for the vet
- Each pet has its own page with medications, health checks and photos.
- A weight chart and full care history are ready to show at the vet.

## check | “Something’s wrong?” | How urgent is it?
- When something seems wrong, the symptom check helps decide how urgent it is.
- It asks about emergency signs first, then what's different about the pet.
- Biscuit has vomited twice and is eating less, so the advice is to call the vet.
- It also notices he takes Apoquel, and suggests asking whether it's a side effect.

## emergency | Emergencies first | Red flags skip straight to help
- Emergency signs, like a male cat straining to pee, skip straight to an emergency screen.
- The check uses fixed, tested rules, not AI, and it never says a pet doesn't need a vet.

## outro | PetTrack | pet-track.vercel.app · github.com/TravisVinay/PetTrack
- PetTrack is live at pet-track.vercel.app, and the code is on GitHub. || PetTrack is live at pet track dot vercel dot app, and the code is on GitHub.
- Thanks for watching!
