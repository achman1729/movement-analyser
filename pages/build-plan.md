# Build plan


## Summary

Version 1 is a personal web app that turns a side-view video of a squat set into a skeleton overlay, joint angles, a rep count and form feedback. At 20 hours a week it takes about 7 weeks, plus a buffer week.

- **Lift:** squat only, filmed side-on.
- **User:** just you, so no accounts, backend or app store.
- **Platform:** React + TypeScript web app, installable on your phone’s home screen.
- **Mode:** recorded sets only; live feedback comes after v1.
- **Processing:** on the device with [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker), so videos never leave your device.
- **Growth:** each exercise and camera view is a profile, so new lifts and views plug in without engine changes. RTMPose is the backup pose model.

v1 is done when you can film a set at the gym, upload it from your phone and read an accurate report in under 2 minutes.

## Architecture

The whole app is a static website: your phone’s browser does all the work, so there is no server to build, run or pay for.

![Everything runs in the browser; no server touches your videos](./drawings/architecture.svg)

Frames travel along the top row and results come back along the middle row. Tuning a check or adding an exercise only touches its profile.

| Layer | Choice | Why |
| --- | --- | --- |
| App | Vite + React + TypeScript | Your existing stack, with a fast dev server |
| Look | Material UI | Ready-made buttons, fields and tables, so there’s no CSS file to write |
| Pose model | [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker): lite, full and heavy | Runs in the browser; VIDEO mode never skips a frame |
| Backup pose model | [RTMPose](https://ar5iv.labs.arxiv.org/html/2303.07399), 26-point Halpe version, via ONNX Runtime Web | Includes feet; finds people without needing a face, so it suits back views |
| Background work | Web Worker | Keeps the page responsive while frames process |
| Charts | MUI X Charts | Smooth time-series charts for the angles |
| Storage | IndexedDB via Dexie | History stays on the device, with no backend |
| Tests | Vitest, Playwright and GitHub Actions | At every push, engine tests run on saved landmarks and browser tests run the whole app |
| Hosting | AWS (S3 and CloudFront), an installable PWA from Epic 11 | Free HTTPS hosting, apart from cents for uploads; works offline once cached |

## How the analysis works

Every video goes through eight steps, all inside the browser.

1. **Load** the video from your camera roll and read its size, length and frame rate.
2. **Step through frames** at a fixed rate (30 or 60 per second), giving each frame a rising timestamp.
3. **Find the body:** [Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker) in VIDEO mode returns 33 landmarks per frame, each with a visibility score, and never skips a frame. Its body mask also gives the edge of your back, from shoulder to hip height: the back line.
4. **Clean the data:** convert landmarks to pixels, keep the side facing the camera, fill short gaps and smooth each track.
5. **Compute angles** for every frame: knee, hip, thigh against horizontal, torso lean and shin.
6. **Split into reps** using hip height scaled to the set’s full range, with two thresholds so jitter can’t create false reps.
7. **Measure each rep:** bottom angles, descent, pause and ascent times, torso lean and bar drift over mid-foot.
8. **Check form and report:** run the squat checks, then show the skeleton over the video, an angle chart, a rep table and clickable flags.

Each joint angle comes from three landmarks A, B and C, where B is the joint itself (knee = hip, knee, ankle):

```text
θ = arccos( BA · BC / (|BA| × |BC|) )
```

Landmarks arrive scaled 0–1 separately for width and height, so multiply x by the video width and y by its height before computing any angle. Skipping this skews every angle on a non-square video.

Smoothing runs forwards and then backwards over the whole set, which removes jitter without the lag a live filter adds. Start with a 6 Hz low-pass filter and tune it on your clips.

Steps 4 to 8 read named joints (hip, knee, heel) from a small mapping layer, never a model’s point numbers. The exercise profile supplies their rep signal, angles and checks. Swapping the pose model or adding an exercise then touches one file.

A 2026 validation study of BlazePose, the model inside Pose Landmarker, found its knee-angle error varies with the angle and with frame quality. On squats, the error (RMSE) fell from 25.43° to 8.78° once low-confidence frames were dropped ([study](https://preprints.jmir.org/preprint/102399)). So the engine skips low-confidence frames, and Epic 8 measures the remaining offset per angle range on your clips and subtracts it.

## Schedule

Fifteen epics fill seven build weeks. At 20 hours each that makes 140 hours, plus a buffer week for anything that slips. Epic 16 comes after that, as the first addition to v1.

| Week | Epic | Finished when |
| --- | --- | --- |
| 1 | [Epic 1: Setup app](#epic-1-setup-app)<br>Scaffold the repo, pose models, Snyk and SonarQube, Harness | The app starts, and the checks from GitHub, Snyk, SonarQube and Harness pass |
| 1 | [Epic 2: Draw skeleton on a canvas over the video](#epic-2-draw-skeleton-on-a-canvas-over-the-video)<br>Joints on the paused frame, skeleton, phone check | The skeleton tracks your own clip on laptop and phone |
| 2 | [Epic 3: Put the app online](#epic-3-put-the-app-online)<br>AWS setup file, uploads from GitHub, test and live sites, security scans, locked AWS account | A phone on mobile data opens the live address and finds the joints in a paused clip |
| 2 | [Epic 4: Analyse the whole video](#epic-4-analyse-the-whole-video)<br>Every frame, Web Worker, model switch, timings, faster reading | A 30-second set processes with no skipped frames |
| 2 | [Epic 5: Replay and save the set](#epic-5-replay-and-save-the-set)<br>Saved joints, synced replay, back line | The skeleton follows the whole replay, and the joints are saved |
| 3 | [Epic 6: Test in real browsers](#epic-6-test-in-real-browsers)<br>Playwright, GitHub, Safari | Browser tests pass on GitHub, and Safari matches Chrome |
| 3 | [Epic 7: Measure the joint angles](#epic-7-measure-the-joint-angles)<br>Clean joints, five angles, angle chart | The knee line dips once per rep, in step with the video |
| 3 | [Epic 8: Check the knee angle by hand](#epic-8-check-the-knee-angle-by-hand)<br>Your labels, offset fix | The knee angle is within 5° of hand measurement, offset removed |
| 4 | [Epic 9: Count and measure reps](#epic-9-count-and-measure-reps)<br>Rep detection, per-rep metrics, evaluation script | The reps and their depth match your labels of the first clip |
| 5 | [Epic 10: Check squat form](#epic-10-check-squat-form)<br>Squat profile, six checks, flags, warnings | Every check runs on your first clip, and the page calls them a trial |
| 6 | [Epic 11: Take it to the gym](#epic-11-take-it-to-the-gym)<br>Guide screen, history, PWA | The app opens without internet and shows a saved set |
| 6 | [Epic 15: Compare sets and follow the bar](#epic-15-compare-sets-and-follow-the-bar)<br>Two sets compared, old lifts judged, first rep over last, bar path | Each of the four works on your first clip or a drawn one, and says that it's a trial |
| 7 | [Epic 14: Test with real videos](#epic-14-test-with-real-videos)<br>All the filming, your labels, tuned limits, refactoring, two gym sessions | Fault clips get flagged, clean reps stay quiet, and every target is met |
| 7 | [Epic 12: Protect the app from hackers](#epic-12-protect-the-app-from-hackers)<br>List of attacks, safe accounts, hostile files, penetration test | The penetration test has no open finding of medium risk or higher |
| 7 | [Epic 13: Log errors and speed](#epic-13-log-errors-and-speed)<br>Logs on the device, OpenSearch on your computer, signs of a break-in | An error, a slow analysis and a blocked address each show up in OpenSearch |
| 8 | Buffer<br>Catch-up only; nothing new gets added | v1 is done: every target is met |
| After v1 | [Epic 16: Show how hard each muscle works](#epic-16-show-how-hard-each-muscle-works)<br>Tension from physics, your weight and the bar, muscles over the video, 3D figure, why it peaks | A squat shows which muscle works hardest at each moment, and why |

Every week has 20 hours, and week 8 is buffer. Epic 16 has no weeks yet.

Epic 4 doesn’t depend on Epic 3, so those two can run side by side. Features 1 to 4 of Epic 12 can come early too, because they protect the app from the day it goes online. Features 1 to 4 of Epic 13 can come right after Epic 5, so the logs help with every epic that follows. Epic 14 comes straight after Epics 11 and 15: the features are built on your first clip, and all further filming waits until then. Otherwise, start an epic only once the previous one has passed its check; if one fails, spend buffer time on it instead of carrying the gap forward. The [last section](#epics-and-features) breaks each epic into features.

## Squat form checks

Six checks make up v1, with a seventh, back rounding, on trial. Every threshold below is a starting guess, tuned against your labelled clips in Epic 14. Until then, the app calls its checks a trial.

| Check | What it measures | Flag when (starting threshold) |
| --- | --- | --- |
| Depth | Thigh angle (hip–knee line against horizontal) at the bottom | More than 5° above your own depth, but parallel (8° above level) is always enough. Without a mobility check, 33° above level counts |
| Depth consistency | Bottom thigh angle across the set | Spread between reps is over 8° |
| Hips rising first | Torso lean during the first third of the ascent | Lean grows by more than 10° |
| Bar drift | Shoulder position (the bar’s stand-in) over mid-foot, against where the rep started | Moves more than 35% of foot length forwards or back |
| Heels lifting | Heel height against standing | Rises more than 10% of foot length |
| Slowing reps | Ascent time against rep 1 | Takes 40% longer than rep 1 |
| Back rounding (trial) | Bend of your lower back at the bottom, from the lower half of the back line | Rounds 10° more than in your flat-back set |

Each check is a small pure function with its threshold in one config file, so tuning never touches the engine. Depth has three levels:

- **Too shallow:** at least halfway down, but not close enough. A dip that stops above halfway doesn’t count as a squat.
- **Close enough:** the thigh is parallel to the ground.
- **Deep enough:** the top of the thigh at the hip is below the top of the knee, as in competitions.

The two limits between them come from reps you have judged yourself.

Back rounding is on trial, because the pose model has no spine points. The check reads the lower half of the back line instead, the part that plates on the bar don’t hide. A loose shirt can still mislead it.

It compares each rep with a set where you keep your back flat, not with standing, because some rounding is normal. In a [2024 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11368446) of 18 experienced lifters, the lower back rounded by 18° on average between the start and the bottom. On your first clip the line bent by about 15°, give or take 3° between reps, so a 10° margin should clear the noise.

The trial needs three short sets without weight, filmed side-on in a fitted top:

1. **Flat back:** this set becomes the baseline.
2. **Flat back again:** the check must flag none of these reps.
3. **Rounding on purpose:** the check must flag at least 9 in 10.

If it fails, or Epic 14 runs short, v1 ships with the six checks. The next thing to try would be [SpinePose](https://arxiv.org/html/2504.08110v1), a second model with nine points along the spine.

Knees caving in is out of reach for v1, because it needs a front view.

## Camera views and exercise profiles

Each exercise-and-view pair is a profile, so new lifts and camera angles plug in without changing the engine. v1 ships one profile: squat from the side.

A profile sets:

1. The joints it needs, by name (hip, knee, heel), not by a model’s point numbers.
2. Its angles and measurements.
3. Its rep signal: hip height for squats and hack squats, wrist height for presses and deadlifts, nose height against the hands for pull-ups, elbow angle for rows and curls.
4. Its checks and thresholds.
5. Its accuracy check: the lift’s main angle measured by hand on 10 clips, with its own offset, as Epic 8 does for the knee.
6. Its setup guide and camera check: overlapping shoulders mean side-on, shoulders far apart mean front or back, and a visible face tells front from back.

| Exercise | Side view | Front view | Back view |
| --- | --- | --- | --- |
| Squat | Depth, torso lean, bar over mid-foot, heels, back rounding (trial) | Knees caving in, stance width, hip shift | Hip shift, left–right balance |
| Hack squat (machine) | Depth from the knee angle, hips lifting off the pad, heels | Knees caving in, stance width | Not useful |
| Deadlift | Start position, hips rising first, bar over mid-foot, lockout | Bar tilt, uneven lockout | Left–right balance |
| Bench press | Bar path, touch point, elbow angle | From the feet: bar tilt, uneven lockout, elbow flare | Not useful |
| Overhead press | Bar path around the face, leaning back, lockout | Bar tilt, uneven lockout, shrug at the top | Same as front |
| Pull-up | Swinging, full hang at the bottom | Chin above hands, shoulders pulled down before the elbows bend | Left–right balance, elbow path |
| Row | Torso angle, elbow travel | Limited | Left–right balance, shoulder blades squeezing together |
| Curl | Elbow angle at the top and bottom, upper arm staying still, body swing | Left–right balance, elbows drifting out | Not useful |

One camera sees movement across the picture well and movement towards it poorly. That is why the side view carries most lifts, while front and back views add left–right checks.

A good knee angle doesn’t mean a good elbow angle, so each new lift gets its own accuracy check. On a picture of a curl that shows 139° at the elbow, the Full model read 156° and Heavy read 147°. No checks go live for a lift until its main angle is within 5° of the hand measurements.

Mainstream pose models don’t track the shoulder blades ([source](https://www.biorxiv.org/content/10.64898/2025.12.04.692368.full.pdf)), so pull-up, press and row profiles estimate them from the shoulder points. Shoulder-to-ear distance, scaled by torso length, shows shrugging up or pulling down; the gap between the shoulders shows the blades squeezing together. Treat both as cues: they miss rotation and winging, and loose clothing blurs them.

Back views are MediaPipe’s weak spot, because its person detector relies on the face ([BlazePose paper](https://arxiv.org/pdf/2006.10204)). Test back-view clips as soon as those profiles start, and move them to RTMPose if MediaPipe loses track of you.

## Recording guide

Film every test set and every real set the same way, because angles are only accurate from a true side view.

- Phone on a tripod at hip height, about 3 m away, looking straight at your side.
- Phone in portrait. Switch to landscape only if the walkout from the rack goes out of frame.
- Phone level, using the camera’s grid or level. If it leans, the thigh and torso angles are off by the same amount.
- 1× lens, not 0.5×, which bends the edges of the picture.
- Whole body, bar and feet in frame for the entire set, from unrack to re-rack.
- 60 fps if your phone offers it; 30 fps at minimum.
- Light from the front or above, not a bright window behind you.
- Fitted clothing, so hips and knees are clearly visible and the back line follows your back, not your shirt.
- Nothing between camera and lifter: rack uprights and plates on the floor can hide joints.

## Testing and accuracy targets

v1 ships when it meets the five targets below on a library of 30 of your own clips.

- 20 normal sets at different loads and rep counts.
- 5 sets with deliberate faults: shallow reps, heels lifting, hips rising first, bar drifting forwards.
- 5 sets in bad conditions: angled camera, baggy clothes, dim light, body partly out of frame.

For each clip, note the rep count and your own depth call per rep, made by pausing at the bottom. On 10 clean clips, also measure the knee by hand in the app: at the bottom, halfway up and standing. Keep one labels file per clip, and fit the knee-angle offset on half of the hand-measured clips.

| Metric | Target |
| --- | --- |
| Rep count | Exact on at least 95% of sets |
| Depth call | Matches yours on at least 90% of reps |
| Bottom knee angle | Within 5° after offset correction, on clips not used to fit it (loosen to 7° if needed) |
| Processing time | Under 60 s for a 30-second set on your phone, full model |
| Bad-condition clips | A quality warning on every one, never silent wrong numbers |

Save each clip’s landmarks as JSON once, so engine tests run in milliseconds without the model. Vitest covers the angle maths, smoothing, rep detection and each check. Playwright, in a folder of its own, tests the whole app in Chrome on a 3-second clip. An evaluation script scores the engine against your labels, and GitHub Actions runs all three on every push.

## Risks and mitigations

The biggest risk is wrong angles from a bad camera position, so the app checks the setup before trusting any number.

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Camera not side-on | Distorted angles and wrong depth calls | Recording guide, plus a warning when left and right hips sit far apart horizontally |
| Joints hidden by plates or uprights | Gaps at the bottom of reps, where it matters most | Visibility threshold, short gaps filled, a warning on long ones |
| Slow processing on your phone | Long waits after each set | Model switch, every second frame for rep counting, faster decoding (WebCodecs) later |
| Mobile browser quirks, especially iOS Safari | Works on the laptop, fails on the phone | Test on your phone from Epic 2 |
| Hip landmark is not the hip crease | Depth calls slightly off the competition standard | Calibrate the depth threshold against your own judged reps |
| MediaPipe misses the knee-angle target, even after offset correction | Angles can’t be trusted | Swap in RTMPose (26-point Halpe version); named joints keep the change to one file |
| New ideas (more lifts, live mode) | v1 never finishes | Park them in After v1 until every target is met |
| Busy weeks cut the 20 hours | The schedule slips | Buffer week, and a done-when check closing each epic |

## After v1

These ideas wait until v1 meets every target, roughly in this order.

1. **Front-view squat profile** for knees caving in and left–right balance.
2. **Hack squat profile (side):** reuses the squat’s joints and rep signal. Depth comes from the knee angle, because you lean back on the machine. Keep the heel, consistency and slowing-rep checks, drop the torso, bar and back-rounding ones, and add one for hips lifting off the pad. Film one set first, to see whether the frame or plates hide your hip or knee.
3. **Bar speed:** the app follows the plate since Epic 15, and a full-size plate is 45 cm across. That gives the scale for how fast the bar moves.
4. **History:** compare sets and track depth and speed over the weeks.
5. **More profiles:** deadlift and curls (side), overhead press (side and front), pull-ups (front and back) and rows (side and back); bench press last, as it is the hardest to track. Each one starts with its own accuracy check.
6. **Compare muscles side by side:** two exercises next to each other, showing how hard each muscle works. It waits until the app has more exercises. There is a [prototype with squats](https://claude.ai/artifact/LHvchipPuzvEbGuDVKcJ9J), which only opens for its owner for now.
7. **Back views:** test MediaPipe early, and move back-view profiles to RTMPose if it loses track of you.
8. **Live mode:** a light model gives audio cues while you film, then the full analysis runs once you rack the bar.
9. **Native app:** wrap the web app or move to React Native, only if the browser becomes the bottleneck.
10. **Public release for other lifters:** parked until v1 is done. When it starts:
    - Pick out the lifter when other people walk through the shot.
    - Test with 10–20 lifters of different builds and clothing, on cheap and current phones.
    - Add a live framing check and default thresholds with presets.
    - Keep data on the device, with export and import.
    - Check TGA wellness rules, privacy law and model licences.
    - Run a beta with lifters from your gym.

## Epics and features

Each epic is a milestone made up of features. Tick a feature off when it works. An epic is finished when it passes its done-when check in the schedule.

### Epic 1: Setup app

- [x] **Feature 1: Scaffold the repo**

  Vite, React, TypeScript, ESLint, Prettier and Vitest, with GitHub Actions running tests.
- [x] **Feature 2: Download the pose models**

  The lite, full and heavy models go into `/public/models`.
- [x] **Feature 3: Add Snyk and SonarQube**

  Snyk looks for known security problems in the packages and in your own code, on every pull request. SonarQube Cloud scans the code on every pull request, and any open issue fails the check. Both need your accounts and the secrets `SNYK_TOKEN` and `SONAR_TOKEN`.
- [x] **Feature 4: Configure Harness**

  On every pull request, a Harness pipeline runs the same checks as GitHub, Snyk and SonarQube included. Its trigger and the two secrets are saved in Harness.

### Epic 2: Draw skeleton on a canvas over the video

- [x] **Feature 1: Run Pose Landmarker on the paused frame**

  Load a clip, pause it and find the joints in that frame.
- [x] **Feature 2: Draw the skeleton on a canvas over the video**

  The joints and the lines between them lie on top of the picture.
- [x] **Feature 3: Check it on your phone**

  Open the dev build on your phone and check the same clip works there.

### Epic 3: Put the app online

- [ ] **Feature 1: Describe the sites for AWS**

  One file sets up private storage, delivery and security headers for a test site and a live site.
- [ ] **Feature 2: Upload the app from GitHub**

  A pull request updates the test site, and `release` updates the live site. Uploads stay off until the sites exist.
- [ ] **Feature 3: Create the sites on AWS**

  You do this step yourself, on an AWS account with the paid account plan.
- [ ] **Feature 4: Try the test site on your phone**

  Pause a real clip over mobile data and check the app finds your joints.
- [ ] **Feature 5: Add SBOM and DAST checks**

  Every pull request makes a list of the packages in the app (the SBOM) and scans the running app for security holes with ZAP (the DAST). GitHub keeps the list and the scan report.
- [ ] **Feature 6: Harden the sites**

  Add more protection to the AWS setup file. The firewall blocks addresses known for attacks, and any address that sends far too many requests. The security headers also switch off everything in the browser that the app doesn’t need, such as the camera and location. AWS keeps the old copy of every file for 30 days, and the upload from GitHub can’t delete those copies, so a damaged site can be put back. Do this before Feature 3.
- [ ] **Feature 7: Lock the AWS account**

  You do this step yourself, before Feature 3. Turn on two-step sign-in for the [root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html), the account’s main sign-in, and never make access keys for it. Make a separate user for daily work. Set a [budget](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/) that emails you when AWS starts to cost money, and turn on [Access Analyzer](https://aws.amazon.com/iam/access-analyzer/pricing/), which warns you when something is open to outsiders. Both are free. On GitHub, let only `release` update the live site, and only after you approve the upload.
- [ ] **Feature 8: Practise an emergency**

  Write one page on what to do if someone gets in: stop the uploads, take the site offline, lock GitHub out of AWS and put the old files back. Try every step on the test site, before the live site opens to others.

### Epic 4: Analyse the whole video

- [x] **Feature 1: Read every frame**

  Step through the video at 30 or 60 fps with rising timestamps, a progress bar and a cancel button.
- [x] **Feature 2: Move detection into a Web Worker**

  The page stays responsive while the model works.
- [x] **Feature 3: Add a model switch and a timing panel**

  Switch between lite, full and heavy. The panel shows ms per frame and the total time.
- [x] **Feature 4: Compare the model speeds**

  Note ms per frame for each model on your phone and laptop, on the page [Model speeds](./model-speeds.md).
- [x] **Feature 5: Cover everything with tests**

  Unit tests cover all plain code and Playwright covers the page in Chrome. The checks on GitHub fail below 100%.
- [x] **Feature 6: Read the video in one go**

  Let the browser’s own decoder unpack each frame once, instead of jumping to every frame. It brings a 30-second set on your phone under 60 seconds.
- [x] **Feature 7: Keep the chosen video**

  The video, model and frame rate survive a refresh until you close the tab. A button removes the video.

### Epic 5: Replay and save the set

- [x] **Feature 1: Save the joints**

  Store the landmarks of every frame, tagged with the camera view, and export them as JSON test fixtures.
- [x] **Feature 2: Replay with the skeleton**

  Play the video with the stored skeleton synced to it.
- [x] **Feature 3: Trace the back line**

  Find the edge of your back and save it with the joints.
- [x] **Tech: Optimise the code**

  Read through the whole project, and make it faster and simpler without changing what it does. It has a `tech/` branch, because it isn’t a feature.
- [x] **Feature 4: Keep analysing when the screen goes off**

  Keep the screen on during the analysis, and carry on from the same frame if the phone pauses the app.

### Epic 6: Test in real browsers

- [x] **Feature 1: Test the app with Playwright**

  Run the whole app in Chrome on a 3-second clip. This comes early, with Feature 5 of Epic 4.
- [x] **Feature 2: Run the browser tests on GitHub**

  Make them pass on every push. They use a drawn test clip, so the repository can stay public. This comes early too, with Feature 5 of Epic 4.
- [ ] **Feature 3: Check the app in Safari**

  Fix how pictures reach the model, then try the app in Safari itself.

### Epic 7: Measure the joint angles

- [x] **Feature 1: Clean the joints**

  Build the engine as a pure TypeScript module: named-joint mapping, pixel conversion, side choice, gap filling and smoothing.
- [x] **Feature 2: Compute the angles**

  Knee, hip, thigh, torso and shin, for every frame.
- [x] **Feature 3: Chart the angles**

  Show them over time, with a cursor synced to the video.
- [x] **Feature 4: Save the exercise**

  Store it with each recording, and treat files without one as squats.

### Epic 8: Check the knee angle by hand

Feature 1, the filming, moved to Epic 14.

- [x] **Feature 2: Label the clips**

  Note rep counts and depth calls for a clip in the app.
- [x] **Feature 3: Measure the knee by hand**

  Press the hip, knee and ankle on a frame in the app: at the bottom, halfway up and standing.
- [x] **Feature 4: Correct the knee angle**

  Work out the app’s offset from the measured frames, correct the angle with it, and check the result on frames it wasn’t made from. Done on three squats of the first clip: the app was up to 8° too high with a bent knee, and is now within 3.6° on a squat left out. Epic 14 repeats the check on more clips.

### Epic 9: Count and measure reps

- [x] **Feature 1: Detect reps**

  Use two thresholds on the profile’s rep signal (hip height for squats), and ignore the walkout and re-rack.
- [x] **Feature 2: Measure each rep**

  Bottom angles, descent, pause and ascent times, torso lean and bar drift.
- [x] **Feature 3: Show a rep table**

  Add rep markers on the video scrubber too.
- [x] **Feature 4: Score the app**

  Write the evaluation script that scores the engine against your labels.
- [x] **Feature 5: Label the depth in three levels**

  Too shallow, close enough or deep enough, in the label panel and in the score.
### Epic 10: Check squat form

- [x] **Feature 1: Write the squat profile**

  For the side view: joints, rep signal, the six checks and their thresholds. Tell each rep’s depth in the three levels.
- [x] **Feature 2: Show flags and a summary**

  Each flag jumps the video to the right moment, and a card sums up the set.
- [x] **Feature 3: Warn about bad clips**

  Add camera-angle and visibility warnings.
- [x] **Feature 4: Judge the depth by your own mobility**

  Film 3 slow squats as deep as is comfortable. That is your own depth, and later squats are judged by it. You can also choose chair height, parallel or below parallel.

### Epic 11: Take it to the gym

- [x] **Feature 1: Add a recording guide screen**

  It shows how to film before you upload.
- [x] **Feature 2: Save past analyses**

  Keep the joints of every analysed set on the device, and list them. Opening one shows the skeleton, reps and checks without the video.
- [x] **Feature 3: Make it installable**

  Turn it into a PWA, with the models cached for offline use.
### Epic 12: Protect the app from hackers

A penetration test is an attack on your own app, to find the holes before someone else does. The app has no server, accounts or passwords, so there is little to break into. What needs protecting is the videos and joints on your device, the files of the website, and the GitHub and AWS accounts that can change them.

No test can prove that an app is unhackable. This epic closes the holes it finds, and makes new ones hard to add.

- [ ] **Feature 1: List what an attacker could try**

  Write down what is worth attacking, how someone could get to it and what stops them today. The penetration test works through this list.
- [ ] **Feature 2: Lock the accounts**

  Turn on two-step sign-in for GitHub, Snyk, SonarQube and Harness. AWS is locked in Epic 3. Give every GitHub job only the rights it needs, pin every action to one exact version, and check that a stranger’s pull request can’t reach the secrets or the websites.
- [x] **Feature 3: Check the downloaded models**

  Compare each pose model with a saved fingerprint, so a swapped file stops the build instead of going online. This comes early, with Epic 3.
- [ ] **Feature 4: Tell people how to report a hole**

  Add a `SECURITY.md`, and turn on private reports on GitHub, so a hole isn’t made public before it’s fixed.
- [ ] **Feature 5: Try hostile files**

  Open broken, huge and disguised videos, and saved recordings that someone has tampered with. The app has to refuse them with a clear message, and never run anything inside them. The useful ones become tests.
- [ ] **Feature 6: Attack the test site**

  This is the penetration test. Run an active ZAP scan, which really attacks the site, unlike the passive one in Epic 3. Then work by hand through the list from Feature 1 and the parts of the [OWASP Web Security Testing Guide](https://owasp.org/projects/web-security-testing-guide) that fit an app without a server. Only attack your own test site, never flood it, and stay within [AWS’s rules for penetration tests](https://aws.amazon.com/security/penetration-testing/).
- [ ] **Feature 7: Fix the holes and test again**

  Give each finding a risk level. Fix everything of medium risk or higher, repeat the attack to prove it’s closed, and write down why any low risk stays.

### Epic 13: Log errors and speed

The app writes down what it does, what goes wrong, how long things take and signs of a break-in. The logs stay on your device for a week. You save them as a file and search them in [OpenSearch](https://opensearch.org), a search engine that runs in Docker on your own computer. So it costs nothing, and the app still sends nothing anywhere. The logs never hold a video, its name or your joints.

- [ ] **Feature 1: Keep logs on the device**

  A small logger that keeps entries through a refresh or a crash, and deletes them after a week.
- [ ] **Feature 2: Search the logs in OpenSearch**

  `pnpm logs:start` starts OpenSearch, and `pnpm logs:load` puts log files into it. A dashboard shows the errors, the speed and the signs of a break-in. Only your own computer can open it.
- [ ] **Feature 3: Log errors and signs of a break-in**

  Log every error in the app, each file it refuses, and everything the security header stops: what it was, and which code tried it. A button saves the logs as a file.
- [ ] **Feature 4: Log the speed**

  Log how long the page, the model, reading the video and the whole analysis take. Each analysis gets one entry with averages and the slowest frames, because an entry per frame would slow the app down.
- [ ] **Feature 5: Record who changed the accounts**

  Someone who changes the app can also switch off its logs, so the real evidence of a break-in is outside it. Load GitHub’s [security log](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/reviewing-your-security-log) and AWS’s [CloudTrail](https://aws.amazon.com/cloudtrail/pricing/) into OpenSearch too. Both keep 90 days for free, and show who did what and from where. This needs the sites from Epic 3. The free CloudFront plan has no visitor logs.
- [ ] **Feature 6: Compare the live files with the build**

  Check that the files on the live site are exactly the ones GitHub built. A swapped file then shows up, whoever put it there.

### Epic 14: Test with real videos

This comes after Epic 11. The features before it are built and tested on one clip of 22 squats, so most limits are guesses. Here you film everything in one or two sessions, and the features change wherever the videos prove them wrong.

- [ ] **Feature 1: Film and label the shallow and deep squats**

  One short clip: about 5 squats that stop between halfway and parallel, and 5 deep ones with raised heels.
- [ ] **Feature 2: Film the library**

  Film a mobility check, and film and label 20 normal sets, 5 deliberate-fault sets and 5 bad-condition sets. Measure the knee by hand on 10 of the clean ones.
- [ ] **Feature 3: Tune the limits**

  Stop when fault clips get flagged and clean reps stay quiet. Then take the word trial off the checks.
- [ ] **Feature 4: Refactor what the videos prove wrong**

  Score the app on every clip, and change the features that miss their target.
- [ ] **Feature 5: Film the back-rounding sets**

  Three sets without weight: two with a flat back and one rounding on purpose.
- [ ] **Feature 6: Try the back-rounding check**

  Run the trial, and switch the check on only if it passes.
- [ ] **Feature 7: Use it at the gym**

  Take it to two real sessions and fix whatever slows you down. Film to report should take under 2 minutes.
- [ ] **Feature 8: Confirm every target**

  Re-run the evaluation and check each target in this plan.

### Epic 15: Compare sets and follow the bar

Four things that show people what the app can do. It comes before Epic 14, so the filming there can test these too.

- [ ] **Feature 1: Compare two sets**

  Such as one with flat feet and one with raised heels. A difference only counts when it's larger than the spread between the reps.
- [ ] **Feature 2: Judge old lifts**

  Was it deep enough? This works on any side video, also a short clip that someone sends you, and saves a picture with the verdict.
- [ ] **Feature 3: Lay the first rep over the last**

  Both figures on the same ankle, to show what changes as you get tired.
- [ ] **Feature 4: Follow the bar**

  Press the plate once, and see the path of the bar over the video with how far it moved in centimetres.

### Epic 16: Show how hard each muscle works

This comes after Epic 14, because the muscle numbers are only as good as the joints they come from. There is a [prototype](https://claude.ai/artifact/5cM6mJqSegvN6bgq2cd8Be) for the squat, which only opens for its owner for now. The numbers are estimates, for comparing muscles with each other, and the app has to say so.

- [ ] **Feature 1: Work out the tension**

  Write the physics in TypeScript. The joints and the weights give the turning force at the hip, knee, ankle and back, and that gets split over the muscles.
- [ ] **Feature 2: Ask for your weight and the bar**

  Both change the forces. Without them, the app can only guess.
- [ ] **Feature 3: Draw the muscles over the video**

  Colour each muscle by its tension while the set replays. Muscles that a side video can't measure get a neutral colour and no number.
- [ ] **Feature 4: Show a 3D figure you can turn**

  It does the same squat, with every leg muscle named.
- [ ] **Feature 5: Explain why it peaks here**

  For each muscle: where in the lift it works hardest, and the reason.

### Buffer week

- [ ] Catch up on anything that slipped; add nothing new
