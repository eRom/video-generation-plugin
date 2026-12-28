# Model references

One file per model, named after its OpenRouter slug (`vendor/model` becomes `vendor-model.md`). Each one covers how to talk to that model, mode by mode: wording, how to name references, sound, traps, a weak and a strong example.

Read this page when the mode or the model is still in doubt.

## Which model does which mode

Only what decides whether a mode is possible, or changes the way to prompt it. The tool validates the rest.

| Mode | HappyWan | Seedance 2.6 | Seedance 2.6 Flash | Gemini Omni 1.2 Flash | Muse Video 2 |
| --- | --- | --- | --- | --- | --- |
| Text to video | yes | yes | yes | yes | yes |
| First frame | yes | yes | yes | yes | through references: "opens on @Image1" |
| First and last frame | yes, last alone too | yes | yes | yes, 10 s at most | through references, approximate |
| Image references | up to 50 | up to 30 | up to 10 | up to 6 | up to 20 |
| Video references | up to 10 | up to 10 | up to 5 | up to 3, very short, sound ignored | up to 5 |
| Audio references | up to 10 | up to 10 | up to 5 | **no** | up to 5 |
| Edit | `task: edit` | `task: edit` **and** trigger words in the prompt | same as 2.6 | `task: edit` | `task: edit` |
| Extend after the end | `task: extend` | `task: extend` **and** trigger words in the prompt | same as 2.6 | `task: extend` | `task: extend` |
| Add before the start | yes | yes | yes | no | no |
| Join several clips | yes | not documented | not documented | no | no |
| Silent file | yes | yes | yes | no, sound always on | no, sound always on |
| Longest clip in one go | 45 s | 30 s | 30 s | 15 s | 30 s |
| Best resolution | 1080p | 4K | 1080p | 4K (upscaled) | 720p |
| Names references as | `@Image1` | `Image 1` or `@Image1` | same as 2.6 | plain words: "the first image" | `@Image1`, case-sensitive |

OpenRouter refuses `task: edit` and `task: extend` for Seedance, which has its own option, `omni_reference_task_type`. `generate_video` makes the translation: use `task` as with the other models. Without `task`, Seedance decides from the words of the prompt.

## Breaking a tie

| Hard part of the request | First choice | Then | Avoid |
| --- | --- | --- | --- |
| Contact, weight, objects hiding each other | Seedance 2.6 | Muse | HappyWan |
| Camera circling a subject, mirrors | Muse | Seedance 2.6 for mirrors | HappyWan |
| Readable sign or text in the scene | HappyWan | Muse, Seedance 2.6 | |
| Pixel-exact opening image | Seedance (either), HappyWan | Omni | Muse |
| Lip sync on a supplied voice | Muse, Seedance 2.6 | HappyWan | Omni |
| Edit in one sentence, nothing else moves | Omni | Muse | |
| Several edits at precise moments | HappyWan | Seedance 2.6 | Omni |
| Dubbing a clip into another language | Seedance 2.6 | HappyWan | Omni: no voice editing |
| More than 20 image references | HappyWan | Seedance 2.6 | |
| Real person's face as a reference, with their consent | Muse | HappyWan | Seedance: ByteDance's rules exclude real faces |
| Quick drafts | Omni | Muse, Seedance 2.6 Flash | HappyWan and Seedance 2.6: slow |
| Vertical or square | any | | Omni for square: 16:9 and 9:16 only |

## Availability

- **Gemini Omni 1.2 Flash** was marked "temporarily unavailable due to an upstream provider issue" on OpenRouter on 27 December 2026, with a return expected in early January. Until then, use Muse for quick work and Seedance 2.6 Flash for an exact first frame.
- **Google does not allow editing or extending uploaded videos for users in the European Economic Area, Switzerland and the United Kingdom.** Clips the model made itself are fine: try their job id in `previous_job_id` rather than their link. How this applies through OpenRouter is not documented: if it is refused, move to Muse or HappyWan.
- A refusal on content (known faces, studio characters, politicians) is not a bug. Do not rephrase to slip past it. Change the subject or tell the user.
- A credit refusal does not mean the account is empty. OpenRouter holds the estimated cost of running jobs against the balance: let them finish, then retry one at a time. Never announce that credits are exhausted: only the user can see the balance.

## Input files

- Images can be local files. Videos and audio must be public HTTPS links: for a clip made here, the temporary link that came with it, which `get_video_result` gives again while it works.
- Muse accepts only 24 fps clips at its own output sizes. Convert first: `ffmpeg -i in.mov -vf "scale=1280:720,fps=24" out.mp4`, with the size that matches the ratio.
- HappyWan, Muse and Seedance return only the added segment of an extension. To join it to the source, both files need the same size, frame rate and codec, or a re-encode.

## Sources and upkeep

Written on 27 December 2026 from OpenRouter's model pages and video guide, and from the vendors' prompting guides:

- OpenRouter: [video generation guide](https://openrouter.ai/docs/guides/overview/multimodal/video-generation), and `https://openrouter.ai/<slug>/llms.txt` for each model
- HappyWan: [prompt guide](https://www.alibabacloud.com/help/en/model-studio/happywan-video-generation-prompt-guide)
- Seedance: [2.6 and 2.5 tutorial](https://docs.byteplus.com/en/docs/ModelArk/seedance-2-6) and [2.5 prompt guide](https://docs.byteplus.com/en/docs/modelark/seedance-2-5-prompt-guide). ByteDance had no prompt guide specific to 2.6 on that date, so the wording advice comes from 2.5
- Gemini Omni: [Omni guide](https://ai.google.dev/gemini-api/docs/omni)
- Muse Video 2: [documentation](https://dev.meta.ai/docs/muse-video) and [prompting skill](https://dev.meta.ai/docs/skills/muse-video-2-guide.md)

Rankings come from the benchmark shown on OpenRouter's pages when there is one (none for Omni and Seedance 2.6 Flash), and from the vendors' documentation otherwise. They are not our own tests.

Keep prices and full setting lists out of these files. The tool validates them, and a copy here would end up contradicting it.
