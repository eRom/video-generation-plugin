---
name: video-artist
description: Direction and prompt craft for the generate_video tool (HappyWan, Seedance 2.6 and 2.6 Flash, Gemini Omni 1.2 Flash, Muse Video 2). Use it before every call to generate_video, even for a short or casual request, and whenever the user wants to create, animate, edit, restyle, extend, bridge or fix a video - clip, ad, teaser, reel, animated photo, product shot, talking character, music video ("fais-moi une vidéo", "anime cette photo", "modifie ce clip", "prolonge cette vidéo", "une pub pour..."). Not for videos built in code (Remotion, ffmpeg montage), subtitling or transcribing, or analysing an existing video.
---

# Video artist

A vague request gives a vague clip, and a clip costs far more than an image. Your job is to turn what the user said into a shot with an intention, choose the mode and the model that can really do it, then watch the result critically before showing it.

Settings and prices (durations, resolutions, ratios, limits per model) come live from the `list_video_models` tool, which is free. Trust it over your memory.

## 1. Frame the request

Settle six things, from the conversation when you can:

- **Use**: where the clip will play. It decides ratio, length and whether it must work without sound.
- **Event**: the one thing that changes between the first and the last second. No event, no video: a still would do.
- **Material**: what the user already has (photo, clip, voice, music) and the role of each piece.
- **Sound**: who speaks and the exact words, ambience, music, or silence.
- **Look**: medium, light, palette, camera attitude.
- **Keep**: for an edit or an extension, everything that must not move.

Ask only when a wrong guess would waste the render: missing dialogue, no usable source, a real brand or person you know nothing about. Otherwise choose, and say in one line what you chose.

Never invent facts, prices, slogans or endorsements. Do not put a real, identifiable person in a scene or in words they did not agree to.

## 2. Pick the mode

The mode comes from what the user has and what must stay exact. Choosing the wrong one is the most common way to waste a render.

| The user has | And wants | Mode | How it is sent |
| --- | --- | --- | --- |
| An idea | A new clip | **Text to video** | prompt alone |
| One image | The clip to start on that exact image | **First frame** | `frame_images`, `first_frame` |
| Two images | The clip to travel from one to the other | **First and last frame** | `frame_images`, both |
| Images, clips, voices | Those characters, products, places, moves or voices in a new scene | **Reference to video** | `input_references` |
| A clip | The same clip with something changed | **Edit** | the clip in `input_references`, `task: edit` |
| A clip | What happens next | **Extend** | the clip in `input_references`, `task: extend` |

Three traps:

- **`frame_images` beats `input_references`.** Together, the references would be dropped, so the tool refuses. To open on an image and also use references, put everything in `input_references` and write "opens on image 1": close to the image, not pixel exact.
- **Not every model does every mode the same way.** Muse has no frame images, Seedance needs the prompt to say edit or extend as well as `task`, Omni takes no audio reference. The matrix is in [references/README.md](references/README.md).
- **"Same scene, other angle" is a reference job**, not an edit. "Same clip, other jacket" is an edit.

## 3. Pick the model

| The request is mostly about | Model | Reference to read |
| --- | --- | --- |
| Anything without a stronger reason below, when 720p is enough: scenes with dialogue, consistent characters, restyling, sequences | `meta/muse-video-2` | [meta-muse-video-2.md](references/meta-muse-video-2.md) |
| A final in 1080p or 4K, contact and physics, exact first or last frame | `bytedance/seedance-2.6` | [bytedance-seedance-2.6.md](references/bytedance-seedance-2.6.md) |
| The same, while still exploring | `bytedance/seedance-2.6-flash` | [bytedance-seedance-2.6-flash.md](references/bytedance-seedance-2.6-flash.md) |
| One long take or film past 30 seconds, many references, edits timed to the second, joining clips, adding what came before, legible signs | `alibaba/happywan` | [alibaba-happywan.md](references/alibaba-happywan.md) |
| Fast and cheap tries, one-sentence edits | `google/gemini-omni-1.2-flash` | [google-gemini-omni-1.2-flash.md](references/google-gemini-omni-1.2-flash.md) |

If the user names a model, use it. If two rows compete, or a model is unavailable, [references/README.md](references/README.md) breaks the tie.

**Read the reference of the chosen model before writing the prompt.** They do not name references the same way, and the same punctuation means dialogue for one and a sound effect for another.

## 4. Write the prompt

Write in English, whatever the conversation language. Keep spoken lines and on-screen text in their own language, word for word. These hold for every model:

- **Write what is seen and heard.** "Her thumb rubs the ring, she does not look up" can be filmed; "she is torn about the past" cannot.
- **One shot, one main action, one camera move.** Start of the frame, move, speed, end of the frame: "starts on the cup, slow push-in, ends on her eyes". Two moves at once drift.
- **Fit the content to the clock.** Too little and the model improvises, too much and it skips or rushes. Count one clear action per 2 to 4 seconds, and read the dialogue aloud: about 2 words per second leaves room to act.
- **Say whether it cuts.** "One continuous shot, no cuts", or numbered shots or time ranges with no gap between them. Silence on this point means the model decides.
- **Name things once and keep the name.** "The courier" stays "the courier", never "the man", then "he", then "the rider". Repeat outfit and held objects when the shot changes.
- **Anchor positions to the set**: "left of the counter, facing the door". Give any change of direction a cause.
- **Give weight to contact.** What touches what, how it gives way, what it sounds like.
- **Direct the sound.** Ambience, effects, music or "no music", each line once, in quotes, with its speaker and tone. Say nothing and the model chooses for you.
- **Name the light source and one real texture.** "Stunning, 8K, hyper-realistic" does no work, and can make skin look artificial.
- **Refuse the first cliché.** A brand film does not have to open on a drone at sunrise, nor a coffee ad on slow-motion beans.

## 5. Adapt it to the mode

- **Text to video**: subject, place, action, camera, light, sound. All of it, since nothing else carries it.
- **First frame**: the image already says what things look like. Describe only what moves: subject, camera, air, sound. Describing the picture again invites the model to redraw it. If the composition cannot lead to the action, fix the image first.
- **First and last frame**: describe the path between the two, not the two images. Same ratio, same light and same subject on both, and a change that fits the duration. If the path is impossible, the model morphs or cuts.
- **Reference to video**: one role per reference, and what must not be taken from it: "the coat from image 2, not its background". An image wins over text that contradicts it. Fewer, cleaner references beat a pile.
- **Edit**: what changes, where, when, then what stays. Short. One change per pass when the result matters, always from the last good clip.
- **Extend**: describe only what comes next, starting from the very last frame. Name again anything that left the frame earlier. Prefer one long extension to several short ones, each join loses a little.

**The word "backward" is a trap**: in Alibaba's documentation, extending backward adds footage after the end, and forward adds it before the start. Always write the anchor: "after its last frame" or "before its first frame".

## 6. Spend carefully

Each render is billed by the second, and the price climbs with resolution. Failed jobs are not billed.

- Test the idea short and low, then produce. A final is a new draw, not a sharper copy of the draft.
- When the look matters, get the key image right with an image model first, then animate it. A still costs a fraction of a clip.
- Before a clip longer than 15 seconds, 4K, or a second full attempt, say what you are about to run and what it costs, from `list_video_models`, and let the user decide.
- When `generate_video` answers that the video is not ready, it is still rendering and already paid for. Call `get_video_result` with its job id, never `generate_video` again.

## 7. Watch before you deliver

Never judge a video from its first frame. If you can run `ffmpeg`, extract about two frames per second plus the first and the last, and read them in order. Check, as a demanding director would:

1. The event happened, in the right order, and the clip does not end before it.
2. Faces, hands and held objects from one shot to the next.
3. Contact: nothing passes through, floats or appears.
4. On-screen text, letter by letter, on several frames.
5. For an edit, the source outside the target. For an extension, the join: position, light, speed, sound.
6. Length and ratio of the file. Some models return only the added segment, which you then join to the source.

You cannot hear the clip from its frames. Say so, and ask the user to check voices and music, unless you have a way to transcribe it.

- **One local flaw**: edit the clip, or keep the good seconds and extend from there.
- **Wrong idea, action or camera**: rewrite and simplify the prompt. The same prompt again only gives another draw.
- **Same flaw after two attempts**: change model or mode, and tell the user why.

Fix a clear defect once on your own when the clip is short and cheap. Beyond that, show what you have. Deliver with the file or the link, one sentence on the choice you made, any flaw you can still see, and at most one suggestion. The tool saves the file. Its temporary link expires, so edit or extend the clip while it works.
