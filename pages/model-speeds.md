# Model speeds

How fast the lite, full and heavy models are on your own devices. The goal is under 60 seconds for a 30-second set on your phone with the full model.

## Results

Each row is one analysis of the test clip at 30 frames per second, so 900 frames.

| Device | Model | Runs on | Finding joints | Reading the video | Total | Frames read |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop | Lite | GPU | 10 ms per frame | 32 ms per frame | 29.3 s | 900 |
| Laptop | Full | GPU | 12 ms per frame | 34 ms per frame | 31.2 s | 900 |
| Laptop | Heavy | GPU | 24 ms per frame | 44 ms per frame | 41.2 s | 900 |
| Phone | Lite | | | | | |
| Phone | Full | | | | | |
| Phone | Heavy | | | | | |

The laptop has an Apple M5 chip and ran Chrome 159 on mains power, on 29 December 2026. Each model ran twice, and the table shows the second run. The first was the same within 1.5 seconds, except for lite, which took 34.0 seconds as the very first run.

On the laptop, reading the video takes longer than finding the joints. The two run side by side, so the total is less than both together. That’s why a smaller model saves little time there.

## How to measure

Use the same clip everywhere, so the numbers can be compared: <a href="/movement-analyser/drawn-squats-30s.mp4" download target="_self">the test clip</a>, ten squats by a drawn figure. On your phone, open this page and save the clip.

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

Close other apps first, plug the device in, and let a warm phone cool down between runs. All three make a real difference.
