# Imagine Studio · Product engineering write-up

## The user problem

Someone preparing a product listing, social post, or visual concept often has an idea but can’t turn it into a detailed creative brief. A blank prompt box makes that first step harder. Imagine Studio helps users start with a short description in everyday language, such as “A studio photo of a blue mug on a sandstone stand.” A single sentence is enough to try an idea and see what the model makes of it. More detail is useful when a particular pose, action, or camera angle matters.

## Version 1

I focused on the shortest path from an idea to a result. Users choose **Image** or **Video**, describe what they want, and select **Create**. The home page shows visual examples and the short prompts behind each idea. Selecting an example fills the prompt box and chooses the matching format. Users can adjust the wording before spending credits.

Text-to-image and text-to-video share the same chat. Queue and rendering messages give users feedback while they wait. The image or playable video appears in the thread with a link to open it. The app offers one straightforward preset per format, so a first-time user can create something without making decisions about models or generation settings.

The Next.js server uses the Magic Hour SDK to submit one job and check its progress while keeping the API key on the server. The first version is focused on generating new media from text. Chat history lasts until refresh, and Magic Hour download links can expire. Magic Hour is a substitute for the fal Agent SDK named in the assignment and requires approval for that substitution.

## Version 2

1. **Image-to-video.** Let users upload a photo or reuse a generated image, then describe how the subject or camera should move.
2. **Video face swap.** Let users supply a video and a replacement face image they have permission to use. Show which face will be replaced before rendering.
3. **Story-to-video.** Turn a written story into a sequence of scenes. Let users review the scene outline, generate clips with consistent characters and settings, and assemble the clips into a short film.

I deferred these features to make the first prompt-to-result flow easy to understand and verify. Image-to-video and face swap add media uploads and previews. Story-to-video builds on Version 1’s single-clip generation and adds scene planning, continuity, and editing.

## What I learned

Getting an image back and getting the requested image are different success criteria. In a local-model trial, an elephant-riding-a-scooter prompt returned a person riding an elephant. That example showed why it matters to test who is doing the action, especially in unusual scenes. It also made visual examples and easy prompt revision a higher priority than adding more settings.

Asynchronous generation is part of the product experience. A useful interface shows whether a job was accepted and gives users a way to identify an existing job after an interruption. That reduces the chance of paying for the same request twice.
