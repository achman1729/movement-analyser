# Model speeds

How fast the lite, full and heavy models are on your own devices. The goal is under 60 seconds for a 30-second set on your phone with the full model.

## Results

Each row is one analysis of the test clip at 30 frames per second, so 900 frames.

| Device | Model | Runs on | Finding joints | Reading the video | Total | Frames read |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop | Lite | | | | | |
| Laptop | Full | | | | | |
| Laptop | Heavy | | | | | |
| Phone | Lite | | | | | |
| Phone | Full | | | | | |
| Phone | Heavy | | | | | |

## How to measure

Use the same clip everywhere, so the numbers can be compared: <a href="/movement-analyser/drawn-squats-30s.mp4" download target="_self">the test clip</a>, ten squats by a drawn figure. On your phone, open this page and save the clip.

1. Start the app on your laptop:

   ```bash
   git switch epic/analyse-whole-video && git pull
   pnpm install
   pnpm models
   pnpm build && pnpm preview
   ```

   This runs the built app, the version people will use.
2. Open the “Local” address on your laptop, or the “Network” address on your phone, on the same Wi-Fi.
3. Choose the clip and a model, leave it at 30 frames per second, and press Analyse. Keep the page open and the screen on until it’s done.
4. Copy the numbers from the Timing panel. Do this once for each model.

Close other apps first, plug the device in, and let a warm phone cool down between runs. All three make a real difference.
