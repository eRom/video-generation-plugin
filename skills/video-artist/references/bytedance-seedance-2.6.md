# Seedance 2.6

`bytedance/seedance-2.6`. The one for finals: best at contact, weight and objects passing behind others, exact first and last frames, up to 4K. The most expensive of the five by far, so explore with [Flash](bytedance-seedance-2.6-flash.md) first. Both read prompts the same way.

It guesses the task from the assets and the words. **Your verbs choose the mode.** An "add" or a "replace" next to a reference clip can turn a new video into an edit.

## Structure

1. **References**: what each asset is for, if any
2. **One sentence**: subject + place + event + style + camera
3. **Shots or timeline**: "Shot 1..." or "0-3s: ...", in whole seconds, no gap
4. **Constants**: light, camera attitude, sound, what never changes

Write what should happen rather than what should not. Negatives are reliable only for subtitles and sound: "No subtitles. No music, natural sound only."

## Text to video

- Ordinary film terms work as they are. For a rare one, add the explanation: "rack focus: the leaves in front blur while her face becomes sharp".
- Describe the action broadly and detail only one or two gestures. Do not time fast repeated ones ("three shakes per second").
- Relative timing works: "After 3 seconds, everyone turns."
- Transitions: give the moment and the method, "at 5s, quick wipe to the left".

## First and last frame

Sent as `frame_images`. The output takes the ratio of the first image, so prepare both at the same ratio. Describe the motion and the sound, not the picture.

> The woman turns from the window to the camera, slowly, and her scarf follows a beat later. Slow push-in, ends on a close-up. Rain on the glass, no music.

If the ratio has to differ, send the images as references and write "Image 1 is the first frame, Image 2 is the last frame": close, not exact.

## Reference to video

Refer to "Image 1", "Video 1", "Audio 1", in the order sent. Bind every one in the text. A name written on the picture itself is not enough.

> Images 1-2 are Lina and correspond to Audio 1. Image 3 is the workshop. Refer to Video 1 for the circling camera only.

- When a reference is accurate, point to it and stop: "Strictly refer to the actions and camera of Video 1". Describing it again competes with it.
- It is most stable with 1 to 8 subjects from images, or 1 to 5 from clips or voices of 5 to 10 seconds.
- **Storyboard**: clean line art, 15 panels or fewer, no text on it. It guides, it does not lock.
- **Keyframes**, stricter: one image per frame, and open with "Use Images 1 to 5 in order as keyframes."
- **Clay render**: simple shapes. Say what to take (camera, movement, light) and which shape is whom.
- ByteDance's rules exclude reference images and clips that show real human faces. Use generated or illustrated characters.

## Edit

No `task: edit` here, it is refused. Send the clip as a reference, leave the ratio out and set `duration` to `-1`: both follow the source, and any other value makes the job fail. Open with the task:

> Editing task: in Video 1, from 4 to 6 seconds, change the man's action from drinking coffee to mopping the floor. Leave everything else unchanged.

- Use one of its trigger words: edit, add, insert, remove, delete, modify, replace, change to.
- Write "from A to B" and point at a single target.
- Sources of 4 to 20 seconds are the most stable, 30 at most. One to five reference images.
- Too much at once is unstable: split it into passes. To add something that follows a path, first generate that element alone, then insert it with a second edit.
- Sound can be edited: "remove the background music from Video 1".
- Dubbing: ask to translate every line and to match the lips, then give each translated line with its speaker and time. Without the script, some of the original speech stays.

## Extend

No `task: extend` either. Send the clip as a reference and use a trigger: continue, extend, continue the story.

> Continue Video 1 after its last frame. The door opens and the woman from Image 1 steps in, out of breath. Same light, same room tone, no cut.

Leave the ratio out, it follows the source, and choose the length. To add footage before it: "Continue the 5 seconds before the first frame of Video 1: ...". Expect only the new segment, to be joined to the source. The MOV format keeps colour and sound closer to the source, for edits as well.

## Sound

Give the speaker first, then the feeling, then the line: Granny Zhou's line (in disbelief): "It looks just like him." Name the language of the line, unless it is Chinese. To drive a face with a supplied voice: "She speaks to the camera, lip-synced to Audio 1."

ByteDance also has a notation: `{dialogue}`, `<sound effect>`, `(music)`. Beware when moving a prompt from HappyWan, where braces mean a sound effect. Plain sentences avoid the confusion.

## Weak and strong

Weak: "A glass falls, super realistic, slow motion, epic."

Strong: "Realistic kitchen at dusk, fixed camera at table height. 0-2s: a full glass of water stands near the edge of an oak table, a cat's paw rests against it. 2-4s: the paw pushes twice, the glass tips, water runs along the grain toward the camera. 4-6s: the glass rolls, stops against a plate, and the cat looks at the lens. Window light from the left. Water, glass on wood, a distant tram. No music, no subtitles."

## When it goes wrong

- Subtitles appear anyway: do not repeat the words of a line elsewhere, do not attach gestures to single words, and avoid reference clips that carry subtitles.
- Music despite "no music": say it at the start and at the end, and name its forms: music, score, melody, ambient pad.
- Glowing eyes: soften the emotion words ("amazed", not "extremely shocked") and add "normal human eyes".
- The edit comes back a fraction of a second shorter: normal. If the length must match, trim the source to 8n+1 frames.
- The job fails on a task mismatch: your verbs say edit or extend and your settings say something else, or the reverse.
