# Help build Chitwan

Thank you for looking. You do not need to understand the whole project: every file in `src` does one thing and says so in its first line.

## Your first change

1. `npm install`, then `npm run dev`
2. Read [docs/architecture.md](docs/architecture.md), above all the list of short names
3. Pick something small, for example a word in `src/people/lines.js` or a price in `src/gameplay/dishes.js`
4. `npm run check`
5. Open a pull request. Say what changed and how you tried it. A picture helps

## What helps most

1. **People who know the place:** wrong names, missing landmarks, streets that look different today
2. **Nepali speakers:** listen to the voices. Software checked the words, not the tone
3. **Real laptops & phones:** frames per second, heat and fan noise on Eco/Low/Medium/High across laptops, Android and iOS devices
4. **Readable code:** this project grew fast, with short names. Clear names and comments in the file you work on are a real contribution
5. **New things:** hands that grip what they hold, clothes that move, traffic that changes lanes, a smaller first download

## Tests

| Command                                                                                                                                                            | When                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `npm test`                                                                                                                                                         | Always. It takes seconds                                                                                     |
| `npx playwright install`                                                                                                                                           | Once, before the browser tests                                                                               |
| `npx playwright test police`                                                                                                                                       | The topic you touched: the names are the files in `tests/e2e`                                                |
| `npm run test:e2e`                                                                                                                                                 | Everything. It draws without a graphics card, so it takes about 10 minutes                                   |
| `npx playwright test whole-map wild-play --project=game`                                                                                                           | After every change to people, vehicles, animals or the world: is everybody and everything there, everywhere? |
| `npx playwright test scenery`                                                                                                                                      | After every change to the world or the graphics settings: is anything of the map missing?                    |
| `npm run build`, then `npx playwright test --project=built --project=safari --project=firefox --project=private --project=iphone --project=ipad --project=android` | After changes to loading, files or sound                                                                     |

When you open a pull request, GitHub runs `npm run check`, plays the whole game, and plays the finished one in Chrome and Edge on Windows, Brave, Opera, a Chrome of 2023, Firefox, Safari, and on an iPhone, an iPad and an Android phone. A test that works only the second time counts as failed: find out why. It is quicker to run your topic on your own computer first.

A test moves the clock of the game itself and chance is the same in every run, so results do not depend on the speed of your computer. `tests/e2e/support/game.js` explains the helpers. When you repair a bug, add a check to `tests/e2e/fixed-bugs.spec.js`.

After a change to the picture, take the same photographs before and after: `npm run film -- places`.

## Rules

- **Light first.** Everything must run on Medium on a laptop without its own graphics card. If a change costs time to draw, say how much: `npm run bench` before and after
- **Honest.** The start screen says what is real and what is invented. Keep that true
- **No real homes and no private people.** Do not mark where anybody lives. Everyone in the game is invented and adult
- **Only free material.** Add a picture, model or sound only if its licence allows it. Name it in `CREDITS.md` and in `src/html/credits.html` in the same change. Do not copy from other games
- **No keys or passwords** in the code
- **No new dependency without a reason.** The game itself uses only three.js
- **One thing per pull request**

By sending a change you agree that your code is under the [MIT licence](LICENSE).
