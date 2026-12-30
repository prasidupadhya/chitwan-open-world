# The map files

Everything is in `public/map`. The game reads it in `src/engine/loadWorld.js` and `src/world/world.js`.

## Coordinates

Files count in metres **east (x)** and **north (y)** of one origin. The game uses the same metres, but its second number points **south**: `z = -y`.

The origin is at 246144 m east, 3065292 m north in UTM zone 45N (EPSG:32645), close to 84.426° E, 27.688° N. So a real position becomes a game position like this:

```python
from pyproj import Transformer

to_utm = Transformer.from_crs(4326, 32645, always_xy=True)

def game_position(longitude, latitude):
    east, north = to_utm.transform(longitude, latitude)
    return east - 246144, -(north - 3065292)
```

## Regions and tiles

The map is cut into **regions** of 8192 m, named by column and row: `1_-2` starts at x = 8192, y = -16384. Each region has 8 × 8 **tiles** of 1024 m. The game loads a region when you come near and builds only the tiles around you.

| File                   | What is in it                                          |
| ---------------------- | ------------------------------------------------------ |
| `main.json`            | The whole map in small: see below                      |
| `terrain/<region>.png` | Heights, kind of ground, river level, park             |
| `vector/<region>.json` | Roads, water, canal crossings, buildings, trees, poles |
| `color/<region>.jpg`   | Satellite colour of the ground                         |
| `detail/<a>_<b>.jpg`   | Finer satellite colour for the city                    |
| `places.json`          | Chowks and neighbourhoods                              |
| `mountains.png`        | Heights of the Himalaya for the horizon                |
| `overview.jpg`         | Picture for the map screen                             |

## `terrain/<region>.png`

An RGB picture. The upper 513 × 513 pixels are one point every 16 m: red and green are the height (`red * 256 + green`, in 0.1 m), blue is the kind of ground (`CLS` in `src/world/world.js`: 0 field, 1 forest, 2 river bed, 3 tall grass, 4 crop, 5 built, 6 gravel, 7 water, 8 marsh, 9 scrub, 10 rock). Below them are 129 × 129 pixels, one every 64 m: red and green are the level of the river, blue is above 99 inside the national park. `src/engine/unpackRegion.js` reads it.

## `vector/<region>.json`

| Key | Content                                                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `r` | Roads: `[kind, width, dirt, bridge, one way, name, points, deck]`. Kind 1 is the highway, larger numbers are smaller roads. Points are in 0.1 m: the first is a position, each further one the difference to the one before. `deck` holds the two heights of a bridge |
| `w` | Water lines: `[kind, half width, points]`, points as above                                                                                                                                                                                                            |
| `x` | Where a road crosses a canal: `[x, y, dx, dy, half width, half length, canal]`                                                                                                                                                                                        |
| `t` | Tiles, by `column_row`. Each may have the parts below                                                                                                                                                                                                                 |

| Part of a tile | Content                                                                                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `b`            | Buildings, base64. For each: number of corners, storeys, flags (1 = shop), side of the front, colour (5 bits each for red, green, blue), then the corners as 16-bit numbers in 0.1 m from the middle of the tile |
| `f`            | What street photos showed: index of the building, height, colour, bays                                                                                                                                           |
| `s`            | Shop signs: name, index of the building, kind                                                                                                                                                                    |
| `g`            | Trees: x, y, size, in metres from the corner of the tile                                                                                                                                                         |
| `p`            | Power poles: x, y in 0.1 m from the corner of the tile, whether it was really seen                                                                                                                               |
| `l`            | Wires from pole to pole: x, y, x, y, same units                                                                                                                                                                  |

## `main.json`

`roads` (the main roads of the whole district, same rows as `r`), `district`, `park`, `towns`, `wards`, `city`, `gaindakot` (outlines, metres), `box` (the edge of the playable map: west, east, south, north), `regions` and `vec` (which files exist), `walls`, `airport`, `towers`, `power`, `cross`, `cable`, `doors` (the 22 businesses you can enter: name, kind, position, direction; the shop front in the street takes its name and trade from here), `fauna` (where animals live), `home` (the invented house of the players: position and directions).

## `places.json`

One row per place: name, kind, x, z (metres **south**, as in the game), and the Nepali name if there is one. The kinds are in `PLACE_KINDS` in `src/world/morePlaces.js`. They are for the search and for the text that says where you are; the map itself names only `LANDMARKS` (`src/gameplay/missions.js`) and the streets. A chowk stands on its junction and gets a name board in the street.

## Where it comes from

OpenStreetMap through Overture Maps, Google Open Buildings, Microsoft building footprints, Copernicus elevation, ESA WorldCover and Sentinel-2: see [CREDITS.md](../CREDITS.md). The places are from OpenStreetMap and Overture Maps. The scripts that made these files used about 4 GB of downloads and are **not** in this project. Small corrections can be made in the files themselves. To rebuild a region, write a script that produces the format above.

**A house next to where somebody lives is that person's address.** Do not add anything that points to a real home.
