# HappyWan

`alibaba/happywan`. The most literal of the five. It follows long scripts, shot lists and time codes, takes the most references, makes the longest clips, and is the only one documented to join several clips. It is also one of the slowest.

## Structure

Short clip: **subject + scene + event + role of each reference**.

Longer or multi-shot clip, in four blocks:

1. **Overview**: length, genre, the story in one sentence
2. **References**: what each asset is for
3. **Setup**: scene, subjects, style, sound, rules that hold for the whole clip
4. **Shots**: "Shot 1, 0-4s: ...", with no gap in the timeline. Tenths of a second are understood: "4.5-6s"

It accepts very long prompts, but the length must serve the clock: too little content and it improvises, too much and it rushes or drops actions.

Negatives work when short: "No subtitles. No background music. No cuts. No slow motion."

## Text to video

- One shot: camera position, scene, then the move from start to end: "Starts low behind the wheel, rises along the frame at walking pace, ends level with her eyes."
- Name special moves directly: dolly zoom, whip pan, bullet time, FPV, crash zoom.
- Say how a shot begins when it does not simply cut: put the transition at the start of the next shot.
- Emotions: give the restraint, not only the feeling. "Sad yet restrained, eyes glistening, no tears falling." Otherwise it overacts.
- Style first, then one or two visible traits. State that characters, props and background share it. Never write "photorealistic" in a stylised piece.

## First and last frame

Sent as `frame_images`, first, last, or both. They cannot be combined with other references. Describe only the path: what moves, how the camera travels, what we hear.

To open on an image and use other references too, send everything as references and write "Use @Image1 as the first frame. @Image2 is the jacket she puts on."

## Reference to video

Tags are `@Image1`, `@Video1`, `@Audio1`, counted per type in the order sent. For each one, say what to take, what to change and what to ignore:

> Use @Video1 for the gesture of handing over the umbrella only, not its characters, place or sound. The woman is @Image1. The street is @Image2, at night instead of noon.

- **Keyframes**: "Use @Image1-@Image5 as keyframes, in order."
- **Shot grid**, one image holding exact frames: "Match the shot grid in @Image1, locking the keyframes at pixel level."
- **Storyboard**, looser: "Follow the storyboard in @Image1. Do not use its line-art style or its annotations."
- **Motion**: "Match the movement to @Video1." Do not describe again a move the reference already shows.
- **Previs or clay render**: map each shape, "the red cylinder is the courier from @Image1".

## Edit

Send the clip with `task: edit`. Say what, where, and what stays:

> In @Video1, replace the blue cap on the man in glasses with the purple knit hat from @Image1. Keep his gestures, his lines and the camera move the same.

- Identify the target so that only one thing in the frame fits.
- Place the change by time ("from 5s to 10s"), by shot ("in Shot 3") or by event ("when the man stands up").
- Name what stays. "Keep their actions and dialogue the same" works better than "keep the rest".
- Several edits in one prompt are fine, unlike with most models.
- Sound edits too: add, remove or rewrite a line, add or remove music.

## Extend and join

Send the clip with `task: extend`. **"Backward" means after the end, "forward" means before the start.** Write the anchor as well:

> Extend @Video1 backward by 5 seconds from its last frame. She closes the door and the light goes out. Keep the framing, the light and the room tone continuous.

- One direction returns only the new segment, to be joined to the source.
- "Extend @Video1 in both directions: 3s forward, before its first frame, and 5s backward, after its last frame" returns the whole clip. Alibaba then counts `duration` as the total, source included.
- Join clips: "Bridge the gap between @Video1 and @Video2", or "Connect @Video1-@Video4 in order into a single video".

## Sound

| What | How to write it |
| --- | --- |
| Dialogue | double quotes, with speaker, language and tone: The baker says in French, tired: "On ferme." |
| Sound effect | braces: {oven bell} |
| Voice cue | angle brackets inside the line: `<sighs>` |
| Music | mood + genre + instruments + tempo + how it evolves |

Keep lines short: past 5 English words per second they get slurred. For a reference track, use one about as long as the clip. For a voice: "The baker speaks with the voice of @Audio1."

## Weak and strong

Weak: "A baker works at night, cinematic, emotional, 8K."

Strong: "10 seconds, realistic, one continuous shot, no cuts. Four in the morning, a small bakery, one warm bulb above the bench, blue street light through the window. A baker in his sixties, flour on his forearms, folds dough with slow, exact gestures. The camera starts on his hands and rises at an even pace to his face. At 6s he stops, listens, and smiles slightly. {A bicycle bell outside.} He says softly in French: "Elle est en avance." No music."

## When it goes wrong

- Objects moving against the logic of the scene, or a full circle around a subject: its weak spots. Use Muse or Seedance.
- Skin too detailed: drop "sharp" and "intense", use "slight" and "subtle".
- People drift or swap sides: anchor them to the furniture and give each move a start, a path and an end.
- It copied too much of a reference: add what to ignore.
