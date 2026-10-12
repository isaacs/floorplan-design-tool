// Traced from 2324-lakeshore-6.pdf.
// All values are in inches. Origin is the inside top-left corner of
// the dining area. The breakfast nook has negative x values.
// Scale: the primary bedroom is 211" x 151" (17' 7" x 12' 7") inside.

export const name = '2324 Lakeshore Ave #6'

const wall = (x1, y1, x2, y2, thickness = 7.5) =>
  ({ kind: 'wall', x1, y1, x2, y2, thickness })

const walls = [
  // exterior
  wall(-3.5, -3.5, 465, -3.5),
  wall(465, -3.5, 465, 308.5),
  wall(465, 308.5, 542.5, 308.5),
  wall(542.5, 308.5, 542.5, 394.5),
  wall(364.5, 394.5, 542.5, 394.5),
  wall(364.5, -3.5, 364.5, 603.5),
  wall(-3.5, 603.5, 364.5, 603.5),
  wall(-3.5, -3.5, -3.5, 140.5),
  wall(-3.5, 264, -3.5, 603.5),
  // breakfast nook
  wall(-115.5, 140.5, -3.5, 140.5),
  wall(-115.5, 140.5, -115.5, 264),
  wall(-115.5, 264, -3.5, 264),
  // kitchen
  wall(74.5, 144.5, 149.5, 144.5),
  wall(149.5, 144.5, 149.5, 244.5),
  wall(149.5, 244.5, 291, 244.5),
  // hall closets and bath
  wall(204, 247, 214, 257),
  wall(247, 244.5, 247, 292.5, 6.5),
  wall(291, 244.5, 291, 292.5),
  wall(254.5, 261, 283, 261, 8.5),
  wall(244.5, 334.5, 244.5, 445.5),
  wall(291, 334.5, 291, 385.5),
  wall(251.5, 361.5, 283.5, 361.5),
  wall(291, 367.5, 364.5, 367.5),
  // bedroom, closets, primary bath
  wall(3, 292, 177, 292, 6.5),
  wall(177, 292, 201, 316, 7),
  wall(201, 316, 201, 403, 7),
  wall(3.5, 445.5, 203.5, 445.5),
  wall(247.25, 445.5, 364.5, 445.5),
  wall(3.5, 494, 108.5, 494),
  wall(115.5, 445.5, 115.5, 552),
  wall(115.5, 552, 146.5, 552),
  wall(146.5, 548.5, 146.5, 603.5),
  wall(2, 499.5, 2, 598, 3.5),
  // balcony store and foyer
  wall(368, 249.5, 372.25, 249.5),
  wall(453.75, 249.5, 461.25, 249.5),
  wall(364.5, 298.5, 465, 298.5),
]

const door = (x, y, width, rotation, hinge, side, style = 'swing') =>
  ({ kind: 'door', x, y, width, rotation, hinge, side, style, thickness: 8 })

const doors = [
  door(-115.5, 172, 32, 90, 'start', -1),
  door(227, 271.5, 28, 49, 'start', 1),
  door(268.75, 292, 37, 0, 'start', 1),
  door(267.75, 334, 39, 0, 'end', -1),
  door(267.75, 390, 37, 0, 'end', 1, 'double'),
  door(244.5, 406, 31.5, 90, 'start', -1),
  door(201, 421.5, 37, 90, 'end', 1),
  door(58.25, 445.5, 32, 0, 'start', -1),
  door(225.5, 445.5, 36, 0, 'start', 1),
  { ...door(147.5, 497, 96, 90, 'end', 1, 'sliding'), thickness: 3 },
  door(146.5, 582, 32, 90, 'start', 1),
  door(364.5, 340, 31.5, 90, 'end', 1),
  door(364.5, 94.5, 88.5, 90, 'end', 1, 'sliding'),
  door(413, 249.5, 74, 0, 'end', -1, 'double'),
  door(494, 308.5, 35.5, 0, 'end', 1),
  door(434, 394.5, 31.5, 0, 'end', 1),
  door(504.75, 394.5, 32, 0, 'start', 1),
]

const win = (x, y, width, rotation = 0) =>
  ({ kind: 'window', x, y, width, rotation, thickness: 8 })

const windows = [
  win(-3.5, 69.5, 88.5, 90),
  win(-3.5, 399, 71.5, 90),
  win(-61.25, 140.5, 66),
  win(-61, 264, 66.5),
  win(112, 603.5, 37.5),
  win(254.5, 603.5, 101.5),
  win(425.75, -3.5, 71),
  win(364.5, 25, 31.5, 90),
  win(364.5, 165, 31.5, 90),
  win(465, 30, 58, 90),
  win(465, 92, 62, 90),
  win(465, 154.5, 57, 90),
  win(465, 212.5, 60, 90),
  win(542.5, 353.5, 61, 90),
]

const fixture = (name, x, y, w, h) => ({
  kind: 'rect', name, x, y, w, h, rotation: 0,
  color: '#9aa0a6', locked: true,
})

const fixtures = [
  fixture('Counter', 95.5, 160.5, 101, 22.5),
  fixture('Stove', 133.5, 192, 25, 40),
  fixture('Fridge', 132.5, 230, 27, 36),
  fixture('Oven', 44, 276, 86, 23.5),
]

const label = (text, x, y) => ({ kind: 'label', text, x, y })

const labels = [
  label('Dining', 86, 64),
  label('Living Room', 263, 126),
  label('Enclosed Balcony', 415, 122),
  label('Store', 413, 271),
  label('Kitchen', 79, 214),
  label('Breakfast Nook', -52, 201),
  label('Bedroom', 99, 369),
  label('Hallway', 223, 366),
  label('Bath', 301, 407),
  label('Foyer', 449, 349),
  label('Primary Bedroom', 257, 522),
  label('Primary Bath', 55, 551),
]

// Floorplan image, cropped from the PDF at 200 dpi.
// origin is the image pixel at inch (0, 0).
export const background = {
  src: '2324-lakeshore-6.jpg',
  width: 2040, height: 1900,
  pxPerInch: 3,
  originX: 382, originY: 52,
}

export const seed = [...walls, ...doors, ...windows, ...fixtures, ...labels]
