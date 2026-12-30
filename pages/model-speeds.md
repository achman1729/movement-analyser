# Model speeds

How fast the lite, full and heavy models are on your own devices. The goal is under 60 seconds for a 30-second set on your phone with the full model.

## Results

Each row is one analysis of the first test clip, unless it says second clip, at 30 frames per second, so 900 frames.

| Device | Model | Runs on | Finding joints | Reading the video | Total | Frames read |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop | Lite | GPU | 10 ms per frame | 32 ms per frame | 29.3 s | 900 |
| Laptop | Full | GPU | 12 ms per frame | 34 ms per frame | 31.2 s | 900 |
| Laptop | Heavy | GPU | 24 ms per frame | 44 ms per frame | 41.2 s | 900 |
| Phone | Lite | | | | | |
| Phone | Full | GPU | 25 ms per frame | 182 ms per frame | 165.1 s | 900 |
| Phone, second clip | Full | GPU | 27 ms per frame | 69 ms per frame | 63.6 s | 900 |
| Phone, real video | Full | GPU | 29 ms per frame | 115 ms per frame | 157.2 s for 45.4 s | 1362 |
| Phone, real video, in one go | Full | GPU | 35 ms per frame | 1 ms per frame | 50.1 s for 45.4 s | 1362 |
| Phone, real video, with the back line | Full | GPU | 36 ms per frame | 116 ms per frame | 158.6 s for 45.4 s | 1362 |
| Phone, real video, with the back line, in one go | Full | GPU | 52 ms per frame | 2 ms per frame | 75.9 s for 45.4 s | 1362 |
| Phone | Heavy | | | | | |

The laptop has an Apple M5 chip and ran Chrome 159 on mains power, on 29 December 2026. Each model ran twice, and the table shows the second run. The first was the same within 1.5 seconds, except for lite, which took 34.0 seconds as the very first run.

On the laptop, reading the video takes longer than finding the joints. The two run side by side, so the total is less than both together. That’s why a smaller model saves little time there.

The phone is a Samsung Galaxy S23 Ultra, measured on 30 December 2026. **It meets the goal:** reading the video in one go, it needs about 33 seconds for a 30-second set.

Before that, the app jumped to every frame, and reading the video took much longer than finding the joints.

Part of that is the test clip’s fault. To jump to a frame, the browser starts at the last complete picture before it (a keyframe) and works its way forward. The first clip had a keyframe only every 8 seconds, so most jumps were long ones. In a test on a computer without a graphics card, the same video with a keyframe every second read 3 times as fast: 17 ms per frame instead of 57. The second clip, below, has a keyframe every second. With it, the phone needed 63.6 seconds instead of 165.1, just over the 60-second goal.

A real video from the phone, filmed at 60 frames per second in 1440 × 2560, took 157 seconds for 45 seconds of squats. That’s about 104 seconds for a 30-second set, well over the goal. So [Feature 6 of Epic 4](./build-plan.md#epic-4-analyse-the-whole-video) reads the video in one go, instead of jumping to every frame. The same video then took 50.1 seconds, three times faster.

With the back line, new in Epic 5, the same video took 75.9 seconds in one go, about 50 seconds for a 30-second set. That still meets the goal, but finding the joints took 52 ms per frame instead of 35. The cause isn’t known yet: it can be the back line, a warm phone or a hidden tab. An earlier run took 36 ms per frame with the back line, but there the browser jumped to every frame, so the graphics card could rest in between. [The setting below](#reading-in-one-go-on-your-phone) makes the browser read in one go.

## How to measure

Use the same clip everywhere, so the numbers can be compared: <a href="/movement-analyser/drawn-squats-30s-v2.mp4" download target="_self">the test clip</a>, ten squats by a drawn figure. On your phone, open this page and save the clip.

1. Start the app on your laptop:

   ```bash
   git fetch origin && git switch -C epic/analyse-whole-video origin/epic/analyse-whole-video
   pnpm install
   pnpm models
   pnpm build && pnpm preview
   ```

   This runs the built app, the version people will use.
2. Open the “Local” address on your laptop, or the “Network” address on your phone, on the same Wi-Fi.
3. Choose the clip and a model, leave it at 30 frames per second, and press Analyse. Keep the page open and the screen on until it’s done.
4. Copy the numbers from the Timing panel. Do this once for each model.

### Reading in one go on your phone

Browsers only offer the fast way on `https://` pages and on the computer itself, not on the “Network” address. Until the app is online, tell Chrome on your Android phone to trust that address:

1. Open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` in Chrome on your phone.
2. Type the whole “Network” address in the box, such as `http://192.168.1.20:4173`, and set it to **Enabled**.
3. Press **Relaunch**, then open the app.

The Timing panel then says “in one go” next to Reading the video. If it says “jumping to each”, the browser used the slow way. Set the flag back to **Disabled** when you’re done.

Close other apps first, plug the device in, and let a warm phone cool down between runs. All three make a real difference.
