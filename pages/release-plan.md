# Release plan


`release` holds finished epics only. Every feature gets its own branch and goes into its epic’s branch. When the epic is finished, it goes into `release` as one merge, with the epic’s name as its title and the release notes below it.

## How it works

![Features go into their epic, and only finished epics go into release](./drawings/release.svg)

| Branch | Starts from | Goes into |
| --- | --- | --- |
| `feature/…` | Its epic’s branch | Its epic’s branch, squashed into one commit |
| `epic/…` | `release` | `release`, as a merge, when the epic is finished |
| `release` | Your first commit | Nowhere. It gets one merge for each finished epic. |
| `main` | Your first commit | Nowhere. It holds the first version of the code for Epics 1, 2, 4 and 5, and each feature copies its part from there. |
| `docs` | Nothing: it has its own history | Nowhere. It holds the documentation page, and every push updates the page. |

Three rules keep this working:

- **Merge an epic only when it’s finished.** All its features are in, and it passes its done-when check in the [build plan](./build-plan.md#schedule).
- **Squash a feature, but never an epic.** A feature becomes one commit. An epic keeps its commits, so you can still see which features it had.
- **Commit only on feature branches.** Even a bug in a finished epic goes into the epic you’re working on, on a branch such as `feature/fix-replay`.

## Names and versions

Name a branch after its title in the build plan, in lower case, with dashes and without “the” or “a”. The feature “Scaffold the repo” becomes `feature/scaffold-repo`. Shorten a long title.

Title a feature’s pull request, and the commit it becomes, like `Feature1(epic1): scaffold the repo`. That way every commit in `release` shows which epic it belongs to.

Work that isn’t a feature, such as making the code faster, gets a `tech/` branch and a title like `Tech(epic5): optimise the code`.

The middle number of a version is the epic’s number:

| Epic | Branch | Version |
| --- | --- | --- |
| Epic 1: Setup app | `epic/setup-app` | `v0.1.0` |
| Epic 2: Draw skeleton on a canvas over the video | `epic/draw-skeleton` | `v0.2.0` |
| Epic 3: Put the app online | `epic/put-app-online` | `v0.3.0` |
| Epic 4: Analyse the whole video | `epic/analyse-whole-video` | `v0.4.0` |
| Epic 5: Replay and save the set | `epic/replay-and-save-set` | `v0.5.0` |
| Epic 6: Test in real browsers | `epic/test-in-real-browsers` | `v0.6.0` |
| Epic 7: Measure the joint angles | `epic/measure-joint-angles` | `v0.7.0` |
| Epic 8: Check the knee angle by hand | `epic/check-knee-angle` | `v0.8.0` |
| Epic 9: Count and measure reps | `epic/count-and-measure-reps` | `v0.9.0` |
| Epic 10: Check squat form | `epic/check-squat-form` | `v0.10.0` |
| Epic 11: Take it to the gym | `epic/take-it-to-gym` | `v0.11.0` |
| Epic 12: Protect the app from hackers | `epic/protect-app-from-hackers` | `v0.12.0` |
| Epic 13: Log errors and speed | `epic/log-errors-and-speed` | `v0.13.0` |
| Epic 14: Test with real videos | `epic/test-with-real-videos` | `v0.14.0` |
| Epic 15: Compare sets and follow the bar | `epic/compare-sets` | `v0.15.0` |
| Epic 16: Show how hard each muscle works | `epic/show-muscle-tension` | `v1.1.0` |

`v1.0.0` is for the finished version 1, once every target in the build plan is met. Epic 16 is built after that, so it becomes `v1.1.0`.

## Before you start

Run everything in the terminal, in your `movement-analyser` folder. You need the GitHub command line tool, `gh`.

## Each epic, step by step

Epic 2 is the example here. Its code is already on `main`, so its features copy from there.

### Start the epic

```bash
git fetch origin
git switch -c epic/draw-skeleton origin/release
git push -u origin epic/draw-skeleton
```

### Build each feature

Give the feature a branch, and commit there as often as you like:

```bash
git switch -c feature/run-pose-landmarker
```

To see what `main` has, list its files with `git ls-tree -r --name-only origin/main`. Copy the ones that belong to the feature, and leave the rest for later features:

```bash
git restore --source origin/main src/pose/mapping.ts src/pose/mapping.test.ts
```

When it works, open a pull request into the epic:

```bash
git push -u origin feature/run-pose-landmarker
gh pr create --base epic/draw-skeleton --title "Feature1(epic2): run Pose Landmarker on the paused frame" --body ""
```

Then merge it:

```bash
gh pr checks --watch && gh pr merge --squash --delete-branch
```

This waits for GitHub’s checks and turns the feature into one commit on the epic’s branch. It also deletes the feature branch and puts your folder back on the epic, ready for the next feature.

### Finish the epic

When every feature is in and the done-when check passes, open the pull request into `release`. The title is the epic’s name and nothing else. The notes have one line for each feature:

```bash
gh pr create --base release --head epic/draw-skeleton --title "Epic 2: Draw skeleton on a canvas over the video" --body-file - <<'EOF'
- **Run Pose Landmarker on the paused frame:** pause a video anywhere, and the app finds your joints.
- **Draw the skeleton on a canvas over the video:** the joints and the lines between them lie on top of the picture.
- **Check it on your phone:** the page also opens on a phone in the same Wi-Fi.

## Known limits

- It looks at one paused frame at a time, and the angles aren't smoothed.
EOF
```

Then merge it and publish the notes:

```bash
epic=epic/draw-skeleton
version=v0.2.0

title=$(gh pr view $epic --json title --jq .title)
notes=$(gh pr view $epic --json body --jq .body)
gh pr checks $epic --watch &&
  gh pr merge $epic --merge --subject "$title" --body "$notes" &&
  gh release create $version --target release --title "$title" --notes "$notes"
```

This waits for GitHub’s checks, merges the epic into `release`, and publishes the same notes on your [Releases page](https://github.com/achman1729/movement-analyser/releases). If a check fails, it stops there and merges nothing.

## See what each epic brought

On GitHub, the [Releases page](https://github.com/achman1729/movement-analyser/releases) lists every finished epic with its notes. Your repository is public, so anyone can read them there. In the terminal:

```bash
git fetch origin
gh release view v0.2.0
git log --first-parent origin/release
```

The second line shows one version. The third shows them all, newest first, because the notes are also in the merges themselves.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `no checks reported` | GitHub hasn’t started them yet. Wait a few seconds and run it again. |
| A check fails | Nothing was merged. Fix it on the same branch, push, and run it again. |
| `push declined due to repository rule violations` | An epic and `release` only take pull requests whose checks are green. Push to a feature branch and open a pull request. |
| You’d rather merge on the website | Use the arrow beside the green button. Choose **Squash and merge** for a feature. For an epic, choose **Create a merge commit** and paste the notes into the message, then run the block without its `gh pr merge` line. |
| You committed on `main` by mistake | Nothing is lost. `git switch -c feature/your-feature` takes the commit along, and `git branch -f main origin/main` puts `main` back. |
