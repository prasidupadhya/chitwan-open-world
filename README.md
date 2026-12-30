# Chitwan Street Heat

[<img src="public/brand/logo.webp" alt="Chitwan Street Heat" width="560">](https://chitwan.app/)

An open-world 3D game on the **real map** of Bharatpur, Sauraha and the nearest part of Chitwan National Park in Nepal. It runs in the browser.

![A street in Bharatpur after rain](docs/images/street-after-rain.jpg)

- 76 km² of real streets, rivers and 56,720 building outlines, with the Himalaya on the horizon
- Two characters, over 2,500 recordings of spoken Nepali by 28 different voices with English underneath, and people who answer
- Cars, jeeps, motorbikes, buses, boats and jet skis with real weights, engines, speed-sensitive steering and tyres
- 74 rhinos, tigers, elephants and 18 more kinds of animal
- Jobs, passengers, three tasks a day and races against the ghost of your best run; traffic police who stop you when you drive recklessly
- Wet roads that mirror the town, rooms behind the windows, clouds with depth, and readable night lighting
- Five graphics presets (Eco, Low, Medium, High, Ultra) plus full Android and iOS mobile touch support

It is written for ordinary laptops. There is no game engine and no framework in it: plain JavaScript modules, [three.js](https://threejs.org) for drawing and [Vite](https://vite.dev) for building.

![The invented house of the players](docs/images/home.jpg)

## Start

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:8000. The page reloads when you save a file.

| Command                  | What it does                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `npm run dev`            | The game with live reload                                                                           |
| `npm run build`          | The finished game in `dist/`, for any static web host. It also starts offline after the first visit |
| `npm start`              | Builds the finished game and opens it                                                               |
| `npm test`               | Quick tests without a browser: vehicle physics, map, files, page                                    |
| `npm run test:e2e`       | Plays the real game in a browser, 31 topics                                                         |
| `npm run check`          | Lint, format, quick tests and build: run it before you send a change                                |
| `npm run film -- places` | Takes pictures in the running game                                                                  |
| `npm run bench`          | Memory, work per frame and drawing load                                                             |
| `npm run build:single`   | The whole game in one HTML file that opens with a double click                                      |

## Where things are

```
src/
  main.js         start, settings, main loop
  engine/         files, loading, input, saving power
  world/          the map, ground, streets, houses, sky, weather
  render/         the last steps to the screen: light, reflections, clouds
  people/         bodies, movement, faces, conversations
  animals/        bodies, gaits, behaviour
  vehicles/       physics, driving, traffic, models
  gameplay/       you, police, jobs, restaurants, shops
  audio/          3D positional sound effects, engines, car radio and music
  ui/             signs on the screen, map, phone, mobile touch HUD
  html/  styles/  the page and responsive mobile/desktop styles around the 3D picture
public/           map, models, textures, sounds: loaded while you play
tests/            unit/ (Vitest), e2e/ and built/ (Playwright)
scripts/          build/, dev/ tools, and the scripts that made the people, vehicles, voices and music
docs/             how it works
```

Start with [docs/architecture.md](docs/architecture.md): it explains the main objects and the short names in the code.

## Help build it

Developers, artists and people who know Chitwan are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to begin and what is needed most.

## What is real, and what is not

The start screen says it in detail. In short: streets, building outlines, rivers, shop names and the shape of the land come from open data. House fronts, colours, the insides of shops, menus, prices, people, jobs and the boats are invented. Outside Narayanghat and Bharatpur-10 the map has not been checked against satellite pictures.

Frames per second, heat and fan noise on real laptops have never been measured. If you do, please tell us.

## Licence

The code is [MIT](LICENSE). The map, voices, sounds and models have their own terms: [LICENSE-ASSETS.md](LICENSE-ASSETS.md) and [CREDITS.md](CREDITS.md). Some satellite pictures and sounds are for non-commercial use only, so **the game as it is may not be sold**.

Not connected with any other game, its publisher, the national park or the businesses on the map.
