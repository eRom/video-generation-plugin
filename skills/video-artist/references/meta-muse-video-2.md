# Muse Video 2

`meta/muse-video-2`. The default: strong at acting, dialogue, consistent characters, circling cameras and sequences, fast, and cheap for its level. Limits to accept: 720p, sound always on, no exact first frame.

## Structure

Write it like a shot in a script: **who, where, what happens, how the camera sees it, what we hear**. A few sentences are enough. When the user already wrote a good prompt, change little.

- Only what is seen or heard. Production notes ("show the brand's values") end up drawn in the picture.
- Say it positively: "the street is empty", not "no people".
- About 10 seconds is its sweet spot. For a long take, write "one continuous shot, no cuts": from 20 seconds it may cut anyway.
- Count at least 1.5 seconds per shot.

## Text to video

- Name what each person holds, and say it again when the shot changes.
- It adds light to dark scenes. For a truly dark look, give it a dark image as reference.
- **Text on screen**: exact words in quotes, the surface, and "it remains unchanged as the camera moves".

## Open or end on an image

There is no `frame_images` field. Send the images as references and place them in the prompt:

> Open on @Image1. She folds the letter and walks to the door, reaching the framing of @Image2 around 5 seconds. End on @Image3.

The result is close to the images, not identical. When it must match to the pixel, use Seedance or HappyWan.

## Reference to video

Tags are `@Image1`, `@Video1`, `@Audio1`: case-sensitive, counted per type. A tag with no file behind it fails the request.

Introduce each one with its role, then use the name:

> Maya is the woman in @Image1. The scene takes place in the diner from @Image2. Maya slides into the booth and pushes the menu away.

- An image wins over text that contradicts it. Fix the image, not the sentence.
- For a character who comes back, send one sheet with several angles, and send it again with every clip.
- Beyond about ten distinct subjects details get lost, beyond about twelve people faces drift.
- For a layout or previs image, never write "render", "mannequin" or "placeholder": you would see them.
- To copy a movement, keep the prompt short, the whole body in frame, and plan several takes.

## Edit

Send the clip with `task: edit` and give a plain order:

> Edit @Video1: turn the snowy evening into a warm, rainy autumn night with wet, reflective pavement. Keep the push-in, the shop front, the bicycle and the neon sign unchanged.

- Name the few things to keep. Do not stack "preserve 100%, change ONLY": it gives back an unchanged copy.
- For a style change: "Restyle @Video1 as a hand-painted watercolour, do not continue it."
- New sound is made unless you end with "Keep @Video1's original audio unchanged."
- Give the source's own length and ratio, so that nothing is cut or cropped.
- To swap in something very specific, make the image of it first and send it as a reference.

## Extend

After the end only, with `task: extend`. Call the source **"the previous video"**, not `@Video1`, and describe only what comes next:

> Continue seamlessly from the previous video. The cook from @Image1 walks out of the kitchen, wiping his hands: "Then order something else."

- To change shot: "Hard cut to..."
- Send the character references again. Keep the same ratio.
- Do not attach the last frame as an image, it already starts from it.
- Meta returns only the new segment: join it to the source.
- For more than 30 seconds: one opening of 20 to 30 seconds, then extensions of 8 to 10.
- Music rarely survives the join. Ask for "no music" and add one track over the finished film.

## Sound

- Each line once, in quotes, with its speaker. Add "no music" or "no speech" when you want none.
- Supplied voice: `Maya speaks with the voice of @Audio1 and says, "I waited."` Use a clean sample of 10 to 12 seconds and no adjective about the voice: it would follow the adjective.
- Two similar voices get mixed up: one speaker per clip.
- Exact soundtrack: end with `Copy the audio from @Audio1 exactly without any changes.` It works for new clips and edits, not for extensions. For lip sync on a song, also write the lines with their times.

## Weak and strong

Weak: "Two friends argue in a diner, dramatic, award-winning."

Strong: "Night, a roadside diner, rain on the window. Dana, in a yellow raincoat, sits across from Joe, who keeps stirring a coffee he does not drink. One continuous shot: starts on the spoon, slow arc to Dana's face. She puts a key on the table and says quietly, "You can stop pretending." The spoon stops. Fridge hum, rain, no music."

## When it goes wrong

- The edit came back identical: too many keep clauses, or a vague order.
- The extension replays the scene: you described the source again.
- Refused: it blocks celebrities, national politicians and famous studio characters, even in a reference image. Change the character.
- A source clip is rejected: wrong size or frame rate. See [README.md](README.md).
