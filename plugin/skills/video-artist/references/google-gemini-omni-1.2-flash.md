# Gemini Omni 1.2 Flash

`google/gemini-omni-1.2-flash`. The conversational one: plain sentences, very fast, very cheap, good at one-line edits. Check the availability note in [README.md](README.md) before choosing it.

## Structure

Natural language, no tags, no keywords. One flowing paragraph: **shot + subject + action + place + light + sound**. It fills in a lot by itself, so write only what matters to you.

**It cuts by default.** Left alone, it builds a small story in several shots. For one shot, say so at the start: "In a single continuous shot, no scene cuts."

Short exclusions work at the end: "No dialogue. No extra sound effects." English is the only language Google has fully evaluated for prompts.

## Text to video

- Timing in plain words: "After 3 seconds, a woman enters", "every 2 seconds, cut to a new place". Time codes work too: `[0-3s] ... [3-7s] ...`
- Give it a principle and it applies it: "Consider micro-detail, expression and timing to create a detailed but entirely natural scene."
- **Text on screen**: give the exact words, including on background signs: 'the street sign says "Rue des Lilas"'.

## First and last frame

Sent as `frame_images`. Two frames allow 3 to 10 seconds. "Make it move" is too weak: give the camera, the subject and the surroundings each something to do.

> The camera drifts right as she lowers the book. Curtains lift in the draught, dust turns in the light. Quiet room, one page turning.

The same image as first and last frame makes a loop.

## Reference to video

Point to references by order and content, never with `@` or angle-bracket tags:

> The woman from the first image carries the bag from the second image through the station in the third. Use the images as character, prop and set references, not as opening frames.

- Up to 3 images of the same person, and 2 different people, before they blur into each other.
- Reference clips are tiny, a few seconds each, and give the look only: their sound is ignored. They cannot be used in an edit or an extension.
- No audio reference at all. For a supplied voice, use Muse or Seedance.

## Edit

Its best trick, and the shorter the better. Long descriptions cause unwanted changes.

| Too much | Right |
| --- | --- |
| "In the video of the man on the sofa, please add a small black cat that runs from the right, jumps onto his lap, and then he strokes its head while looking down." | "Add a cat that jumps onto his lap, he begins to pet it. Keep everything else the same." |
| "Remove the phone he is holding and fill in the background so that his hand looks empty." | "Make the phone invisible. Keep everything else the same." |

- End with "Keep everything else the same."
- An image can come along: "Replace the hat with the one in the image."
- The sound is kept, slightly adapted. To get entirely new sound, send the clip without its audio track.
- It does not edit voices. Sources of 15 seconds at most.

## Extend

After the end only, 3 to 10 seconds at a time, up to 30 seconds in total.

> The scene continues without a cut. He closes the umbrella and sits down. The rain fades, a radio starts next door.

- It looks only at the last 10 seconds. Name again, or send as an image, anyone seen earlier.
- Time codes restart at 0 with the new part.
- Say whether it continues or cuts, and what the sound does.
- It cannot add dialogue to an uploaded clip in which someone speaks.

## Sound

Always on. If the user wants silence, remove the track afterwards. Describe the sound you want, music above all: "A tinny radio plays an old waltz in the next room." Otherwise it chooses.

## Weak and strong

Weak: "Cat at the window, cute, high quality."

Strong: "In a single continuous handheld shot, no scene cuts: a tabby cat on a sunny windowsill watches the garden. Its tail twitches slowly, one ear turns toward a sound behind it, then it looks straight at us. Dust in the light. A light breeze, distant birds. No dialogue, no music."

## When it goes wrong

- Unwanted cuts: the single-shot instruction was missing or came too late.
- The edit changed the whole scene: shorten the prompt.
- It opened on the reference image: say that the images are references, not opening frames.
- Soft detail in 1080p or 4K: those sizes are upscaled. For a real high-resolution final, use Seedance 2.6.
