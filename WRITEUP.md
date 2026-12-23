# Imagine Studio · Product engineering write-up

## The user problem

Someone preparing a product listing, social post, or visual concept can have a clear idea and still struggle to write a detailed creative brief. A blank prompt box makes that first step harder. Imagine Studio starts with recognizable visual examples and the short prompts behind them. A seller could try “A studio photo of a blue mug on a sandstone stand,” then refine the background after seeing the first result.

## Version 1

I focused on two actions that deliver value in one session: create an image and revise it. The home page lets users start from an editable example or their own short prompt. The chat shows the request’s progress, lets users review generation approvals, and displays the image in the thread. **Edit this image** reuses the generated image as a reference so the user can describe only the change.

The Next.js server uses the official fal Agent SDK. It keeps credentials on the server, streams snapshots from the same response, and passes fal’s conversation and artifact IDs for follow-ups. A reviewer login protects the deployed app and its generation endpoint. Recovery observes the existing response instead of submitting another paid job.

## Version 2

1. **Save projects.** Let users return after a refresh and recover earlier work.
2. **Image-to-video and text-to-video.** Let users animate a still or create a short clip from a prompt when video access is available.
3. **Video face swap.** Let users preview the targeted face using media they have permission to use.
4. **Story-to-video.** Turn a written story into a scene outline, then generate and assemble clips with consistent characters and settings.

I prioritized image iteration because the assignment key supports image generation and editing. Video would require additional model access, and multi-scene work adds story planning, continuity, and editing.

## What I learned

Getting an image back and getting the requested image are different success criteria. A local model once returned a person riding an elephant when asked for an elephant riding a scooter. That example showed why unusual subject–action relationships deserve explicit testing and why easy revision matters. A separate implementation lesson was that an interrupted browser connection can leave a paid render running. Keeping fal’s response ID gives the user a way to check before spending again.
