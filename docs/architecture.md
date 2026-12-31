# How the game works

## The main objects

| Object                     | Made in                | What it is                                                                                                        |
| -------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Game` (`g`, in tests `G`) | `gameplay/game.js`     | You, everyone around you and one step of time: `g.step(seconds)`                                                  |
| `Missions` (`MS`)          | `gameplay/missions.js` | Jobs, landmarks and what they pay                                                                                 |
| World (`w`, `G.w`)         | `world/world.js`       | The map as data: heights, roads, houses, water, routes, walls. It draws nothing, so the unit tests run it in Node |
| View (`VIEW`)              | `world/scene.js`       | Everything you see that does not move by itself, and the picture itself: `VIEW.render()`                          |
| UI (`ui`, `UIX`)           | `ui/hud.js`            | Signs on the screen, small map, large map                                                                         |
| Stage (`ui.stage`)         | `ui/stage.js`          | The live picture behind the start screen and the menus where you choose clothes, vehicles and gestures            |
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

Who is out where and when is decided in one place, `people/whoIsOut.js`: it looks at the land (`town`, `village`, `fields`, `wild`), the hour and the rain, and says how many people walk there, who they are, what drives past and which roads a vehicle may take. Nobody is on foot in the forest, and in the national park there are only jeeps, by day.

Some things keep their own state and get one `step()` a frame from `Game`: `g.patrol` (traffic police, `trafficPolice.js`), `g.rides` (passengers), `g.close` (close calls), `g.today` (tasks of the day), `g.events` and `g.stalls`.

## The picture of a rainy evening

`render/graphicsBudgetController.js` (`VIEW.gfx`) decides everything about it. It knows the preset (`QualityPreset`: `Low`, `Medium` or `High`), `wetness` and `rain` from 0 to 1, and `storm`. `world/weather.js` tells it what falls from the sky, everything else only asks it. What a preset may cost is in `render/qualityPresets.js`: `BUDGET` holds the hard limits, `EFFECTS` and `LEVELS` the amounts inside them. Eco and Low on the start screen are the preset Low, High and Ultra are High.

| Limit                                  | Low                       | Medium                      | High                    |
| -------------------------------------- | ------------------------- | --------------------------- | ----------------------- |
| Pixels per CSS pixel (phone)           | 1 (1)                     | 1.5 (1.25)                  | 2 (1.5)                 |
| Longest side of a texture (phone)      | 1024 (1024)               | 1536 (1024)                 | 2048 (1536)             |
| Shadow map                             | 1024                      | 2048                        | 3072                    |
| Mirror in water                        | none                      | small, what stands close by | large                   |
| Passes after the scene                 | none (tone mapping, MSAA) | glow of lamps, grading      | AO, bloom, DoF, grading |
| Frames a second on a phone             | 30                        | as many as stay cool        | as many as stay cool    |
| Milliseconds before it gets less sharp | 25                        | 20                          | 25                      |

- **The first setting** comes from `engine/device.js`: a phone gets Low, a fast phone chip Medium. High is never chosen for you
- **A change of the setting** (`setGraphics` in `main.js`) keeps the people, vehicles and the game. The scenery is given back (`render/release.js`) and built again while the screen is dark, so the street stands when it gets light
- **People** choose the full or the light body by themselves, by the distance from the camera (`people/bodies.js`)
- **Dynamic resolution** is `engine/frameBudget.js`: the mean of the last 60 pictures against the limit above
- **Pictures** come from one loader, `engine/pictures.js`, as KTX2. `scripts/textures/ktx2.js` makes them from the files in `scripts/textures/sources`
- **Ground, leaves and grass** (`world/undergrowth.js` lets the graphics card place grass, bushes and stones) are modelled in Blender: `scripts/nature/model_nature.py` photographs them, `pack_nature.py` puts them together. `world/terrain.js` lets two grounds meet by their heights, so blades lie over soil and sand between stones; `cutouts` in `world/trees.js` keeps leaves whole at every size
- **Nothing is thrown away in a frame.** No new vectors, matrices, shapes or lists in the loop: `node scripts/dev/allocations.js` shows who does. `node scripts/dev/switch-presets.js` shows the graphics memory from Low to High and back
- F3, `?debug=1` or the pause menu show frame time, draw calls and memory

| Effect                                                    | File                                                                 | Low                    | Medium            | High              |
| --------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------- | ----------------- | ----------------- |
| Far hills with crests and gullies (displacement, normals) | `world/sky.js`, `render/reliefMap.js`                                | yes                    | yes               | finer             |
| Clear lacquer on paint                                    | `vehicles/vehicleParts.js`                                           | thin                   | yes               | yes               |
| Contact shade under vehicles, people and animals          | `vehicles/groundMarks.js`; the soft corners are in the two pipelines | 70                     | 110               | 150               |
| HDRI skies of dusk and storm, also as light (PMREM)       | `render/eveningSky.js`                                               | sky, paint, glass      | everything        | everything        |
| Rough and smooth spots of the road, puddles               | `render/ormMap.js`, `render/filmLook.js`                             | puddles                | yes               | yes               |
| Mirror in puddles and rivers                              | `Mirror` in `render/filmLook.js`                                     | no: colours of the sky | every 4th picture | every 2nd picture |
| Spray, splashes, rain, exhaust                            | `render/particles.js`, `vehicles/wheelSpray.js`                      | 300 drops              | 900               | 1800              |
| Haze and headlight beams                                  | `render/fog.js`, `Beams` in `world/streetLamps.js`                   | 4 beams                | 10                | 16                |
| Soft background (depth of field), can be turned off       | `render/depthOfField.js`                                             | no                     | half              | yes               |
| Cool shadows, warm lamps (a colour table)                 | `render/grading.js`                                                  | no                     | yes               | yes               |
| Outlines of sal trees and grass, glow and signs of towns  | `world/teraiHorizon.js`                                              | few                    | more              | most              |
| Lightning                                                 | `world/lightning.js`                                                 | yes                    | yes               | yes               |
| Rain on the windows, wipers                               | `render/windscreen.js`                                               | one layer              | two               | two               |
| Suspension, wider and shaking view, flickering lamps      | `vehicles/drivingFeel.js`                                            | yes                    | yes               | yes               |

- **Who owns it gives it back.** Every texture, pass, mesh and material of these effects goes through `gfx.own(thing)`. `gfx.dispose()` frees them all when you leave the page, `gfx.drop(thing)` frees one
- **Wetness is one uniform.** `render/dampSurfaces.js` puts it into every lit material. A material with a rain look of its own (roads, ground, water) says `dry(material)`
- `npm run film -- rainy-evening` takes the pictures to compare before and after a change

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
- **You stand on what you see.** `w.surface(x, z, y)` is the height for feet, `w.wheels()` the same for wheels. The floors, kerbs and steps of a hand-built place are read from its model (`world/drawnFloors.js`). Give leaves a material with `userData.leaf`, so that nobody stands on them
- **Light of street lamps** is one picture of the ground (`world/streetLamps.js`), not a light for each lamp
- **Texture limits.** A shader may read 16 pictures at once. Some materials are close to that
- **Two pictures.** The far world is drawn first with its own camera (`VIEW.bg`), then the near one (`VIEW.scene`)
- **Save games** are in the browser (`localStorage`, names start with `narayanghat-save-v1`). Do not change these names: players would lose their money

## How to add …

| …                 | Do this                                                                                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a line of speech  | Add it to `people/lines.js`. Without a recording the text is still shown. Recording needs an ElevenLabs key: `scripts/voices/record.py`, then `pack_voices.py`         |
| a dish            | `gameplay/dishes.js`, its look in `models/plates.js`, who sells it in `gameplay/restaurantMenus.js`                                                                    |
| a vehicle         | A row in `vehicles/vehicleData.js`, its body in `vehicles/makeVehicle.js`, its weight and engine in `vehicles/physics.js`, and a check in `tests/unit/physics.test.js` |
| an animal         | A row in `animals/speciesData.js`, its body in `animals/species.js`, how it walks in `animals/animalPoses.js`                                                          |
| a job             | `gameplay/moreJobs.js`: copy a short one. Play it to the end in `tests/e2e/more-jobs.spec.js`                                                                          |
| a task of the day | A row in `TASKS` in `gameplay/today.js`, and `g.today.did("name")` where it happens                                                                                    |
| a sound           | The file into `public/audio`, a row in `audio/soundList.js`, and its author in `CREDITS.md`                                                                            |
| a menu            | `ui.menu(title, text, list, pick, { stage, look, ok })` in `ui/hud.js`; what the camera shows is a shot of `ui/stage.js`                                               |
| a setting         | A `.set` row in `html/pause-menu.html` and its `onchange` in `main.js`. A `<select>` gets its row of buttons from `ui/choices.js`                                      |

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
| `scripts/textures` | Rooms behind windows, materials, the table of sky colours, HDRIs |
| `scripts/voices`   | Recording with ElevenLabs, checks by speech recognition, packing |
| `scripts/music`    | The eight songs and the sound effects                            |
| `scripts/dev`      | Pictures and measurements in the running game                    |
