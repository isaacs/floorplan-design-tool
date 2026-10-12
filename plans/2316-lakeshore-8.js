// Traced from 2316-lakeshore-8.pdf.
// All values are in inches. Origin is the inside top-left corner.
// Scale: the bedrooms are 144" wide inside.

const wall = (x1, y1, x2, y2, thickness = 7.5) =>
  ({ kind: 'wall', x1, y1, x2, y2, thickness })

const walls = [
  // exterior
  wall(-3.5, -3.5, 344.5, -3.5),
  wall(344.5, -3.5, 344.5, 586.5),
  wall(-3.5, 586.5, 344.5, 586.5),
  wall(-3.5, -3.5, -3.5, 586.5),
  // bedroom / living divider
  wall(147.5, -3.5, 147.5, 330),
  wall(147.5, 372.5, 147.5, 586.5),
  // closets and baths
  wall(4, 226.5, 98, 226.5),
  wall(105, 199.5, 105, 392),
  wall(47, 299, 98, 299),
  wall(39.5, 297, 39.5, 331),
  wall(4, 331, 39.5, 331),
  wall(4, 391, 98, 391),
  wall(73.5, 391, 73.5, 422.5),
  wall(81, 422.5, 107, 422.5),
  // foyer closets and kitchen
  wall(204.5, 385.5, 270, 385.5),
  wall(237.5, 385.5, 237.5, 586.5),
  wall(204.5, 385.5, 204.5, 586.5),
  wall(212, 462.5, 230, 462.5),
  wall(212, 544, 230, 544),
]

const door = (x, y, width, rotation, hinge, side, style = 'swing') =>
  ({ kind: 'door', x, y, width, rotation, hinge, side, style, thickness: 8 })

const doors = [
  door(176, 586.5, 36, 0, 'end', -1),
  door(126, 287, 32, 0, 'end', -1),
  door(105, 268, 32, 90, 'end', 1),
  door(105, 353, 32, 90, 'start', 1),
  door(105, 406, 24, 90, 'end', -1),
  door(126, 422.5, 32, 0, 'end', 1),
  door(204.5, 424, 61, 90, 'end', 1, 'double'),
  door(204.5, 513, 39, 90, 'end', 1, 'double'),
  door(204.5, 564, 37, 90, 'end', 1, 'double'),
  door(227.75, -3.5, 94, 0, 'end', 1, 'sliding'),
  { ...door(51, 199, 94, 0, 'end', 1, 'sliding'), thickness: 3 },
  { ...door(33.5, 421.5, 66, 0, 'end', 1, 'sliding'), thickness: 3 },
]

const win = (x, y, width, rotation = 0) =>
  ({ kind: 'window', x, y, width, rotation, thickness: 8 })

const windows = [
  win(69.25, -3.5, 108),
  win(301, -3.5, 52),
  win(74, 586.5, 77),
  win(290, 586.5, 80),
]

const fixture = (name, x, y, w, h) => ({
  kind: 'rect', name, x, y, w, h, rotation: 0,
  color: '#9aa0a6', locked: true,
})

const fixtures = [
  fixture('Fireplace', 169.75, 99, 37.5, 55),
  fixture('Built-in', 162, 35.75, 21.5, 71.5),
  fixture('Counter', 253.25, 464, 24, 150),
  fixture('Counter', 328, 464.5, 25, 149),
]

const label = (text, x, y) => ({ kind: 'label', text, x, y })

const labels = [
  label('Primary Bedroom', 74, 100),
  label('Living', 250, 110),
  label('Dining', 250, 290),
  label('Bath', 52, 262),
  label('Bath', 52, 362),
  label('Bedroom', 74, 500),
  label('Foyer', 176, 540),
  label('Kitchen', 290, 520),
]

export const name = '2316 Lakeshore Ave #8'

// Floorplan image, cropped from the PDF at 200 dpi.
// origin is the image pixel at inch (0, 0).
export const background = {
  src: '2316-lakeshore-8.jpg',
  width: 1340, height: 2360,
  pxPerInch: 496 / 144,
  originX: 83, originY: 274,
}

export const seed = [...walls, ...doors, ...windows, ...fixtures, ...labels]
