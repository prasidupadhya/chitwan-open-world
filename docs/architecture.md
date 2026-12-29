# How the game works

## The main objects

| Object                     | Made in                | What it is                                                                                                        |
| -------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Game` (`g`, in tests `G`) | `gameplay/game.js`     | You, everyone around you and one step of time: `g.step(seconds)`                                                  |
| `Missions` (`MS`)          | `gameplay/missions.js` | Jobs, landmarks and what they pay                                                                                 |
| World (`w`, `G.w`)         | `world/world.js`       | The map as data: heights, roads, houses, water, routes, walls. It draws nothing, so the unit tests run it in Node |
| View (`VIEW`)              | `world/scene.js`       | Everything you see that does not move by itself, and the picture itself: `VIEW.render()`                          |
| UI (`ui`, `UIX`)           | `ui/hud.js`            | Signs on the screen, small map, large map                                                                         |
| `audio`                    | `audio/audio.js`       | All sound                                                                                                         |

`main.js` makes them, reads the settings and runs the loop.

## One frame

1. `engine/input.js` puts keyboard, mouse, gamepad and touch into `g.input`
2. `g.step(1/60)` moves everything. The step always has the same length. Between two steps the picture blends their positions, so 144 Hz screens are smooth too
3. `g.camera()` places the camera
4. `view.update()` builds and drops tiles around you, a few milliseconds per frame
5. `view.render()` draws: `render/mediumPipeline.js` or `render/highPipeline.js`
6. `engine/powerSaver.js` measures the graphics chip and draws less if it works too hard

`Game` is large, so its methods are in topic files that are joined with `Object.assign(Game.prototype, …)` at the end of `game.js`: `player`, `fighting`, `police`, `effects`, `camera`, `ballistics`, `traffic`, `driving`, `townspeople`, `wildlife`, `boats`, `companion`. In those files `this` is the game.

## Short names

The code uses the same short names everywhere:

| Name                                          | Meaning                                                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `x`, `y`, `z`                                 | metres east, up, **south** ([map-format.md](map-format.md))                                                                          |
| `yaw`                                         | direction in radians, 0 looks south (+z)                                                                                             |
| `g.p`                                         | you: `x y z yaw`, `hp` health, `money`, `heat` police stars, `veh` your vehicle, `mount` your animal, `mode` (`foot`, `veh`, `dead`) |
| `g.peds`, `g.vehicles`, `g.animals`, `g.cops` | who is around                                                                                                                        |
| `o`                                           | the person, animal or thing at hand                                                                                                  |
| `v`                                           | a vehicle                                                                                                                            |
| `m`, `mesh`                                   | its three.js object                                                                                                                  |
| `userData.B`                                  | the bones of a person: `hip`, `hd` head, `eL` left eye, `fR` right forearm, …                                                        |
| `k`                                           | kind, for example `"bike"` or `"tiger"`                                                                                              |
| `T`, `blds`                                   | a map tile and its buildings                                                                                                         |
| `R()`                                         | a random number from 0 to 1                                                                                                          |
| `dt`                                          | seconds since the last step                                                                                                          |

When you work on a file, replacing a short name with a clear one is welcome.

## Things that will surprise you

- **Order of imports.** `render/fog.js` and `world/streetLamps.js` change how three.js builds _every_ material. `main.js` imports them first. Import them first in your own experiments too
- **Files are packed in the finished game.** Ask for them with `bin()`, `json()` or `FILE()` from `engine/assets.js`, never with a plain path. `main.json` becomes `main_t.bin`, and that name must not collide with another file: the build stops if it does
- **People and vehicles are not glTF.** They have their own small formats, written by `scripts/people` and `scripts/vehicles`, with far versions inside
- **The bumps you feel are the marks you see.** `world/roadMarks.js` is used by the wheels and by the shader of the road. Change both together
- **Light of street lamps** is one picture of the ground (`world/streetLamps.js`), not a light for each lamp
- **Texture limits.** A shader may read 16 pictures at once. Some materials are close to that
- **Two pictures.** The far world is drawn first with its own camera (`VIEW.bg`), then the near one (`VIEW.scene`)
- **Save games** are in the browser (`localStorage`, names start with `narayanghat-save-v1`). Do not change these names: players would lose their money

## How to add …

| …                | Do this                                                                                                                                                                |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a line of speech | Add it to `people/lines.js`. Without a recording the text is still shown. Recording needs an ElevenLabs key: `scripts/voices/record.py`, then `pack_voices.py`         |
| a dish           | `gameplay/dishes.js`, its look in `models/plates.js`, who sells it in `gameplay/restaurantMenus.js`                                                                    |
| a vehicle        | A row in `vehicles/vehicleData.js`, its body in `vehicles/makeVehicle.js`, its weight and engine in `vehicles/physics.js`, and a check in `tests/unit/physics.test.js` |
| an animal        | A row in `animals/speciesData.js`, its body in `animals/species.js`, how it walks in `animals/animalPoses.js`                                                          |
| a job            | `gameplay/moreJobs.js`: copy a short one. Play it to the end in `tests/e2e/more-jobs.spec.js`                                                                          |
| a sound          | The file into `public/audio`, a row in `audio/soundList.js`, and its author in `CREDITS.md`                                                                            |

## Trying things out

The tests and `npm run film` run the game in a browser and can reach `G`, `MS`, `VIEW`, `UIX` and `STEP`. The same names work in the console of your own browser:

```js
G.time = 20; // evening
G.pay(5000, "found it");
G.addVehicle("bike", G.p.x + 2, G.p.z, 0);
```

## The scripts

The game does not need them. They made the files in `public`, and they expect Python with NumPy, SciPy and OpenCV, some also Blender's `bpy`, and their working files in a folder `raw/` that is not part of the project.

| Folder             | Makes                                                            |
| ------------------ | ---------------------------------------------------------------- |
| `scripts/people`   | Bodies from MakeHuman, their clothes, gestures                   |
| `scripts/vehicles` | Vehicle bodies in Blender, and the openings behind their windows |
| `scripts/textures` | Rooms behind windows, materials, the table of sky colours        |
| `scripts/voices`   | Recording with ElevenLabs, checks by speech recognition, packing |
| `scripts/music`    | The eight songs and the sound effects                            |
| `scripts/dev`      | Pictures and measurements in the running game                    |
