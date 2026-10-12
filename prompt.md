I'm designing a floorplan of an apartment, and would like to
create a little web site where I can add various features
(rectangles of various dimensions, and circles of various
widths), and then move them around the floorplan. I'm going to
use this to define where the bed should go, couches, etc.

Create the app as a node application, and use a local sqlite
database as the data store.

The site should let you define where to put walls, doors, and
windows, and then lay out various shapes within the space
created.

Rectanges should be able to be rotated as needed.

All dimensions should be in feet and inches.

This is just a one-off app for my own use, so don't worry about
tests, documentation, or anything else. Let's just have some fun
with it, so I can decide what furniture to buy in which sizes.

The initial floor plan of the space is in `initial-floorplan.pdf`
The bedrooms are 12' (144") wide, so calculate the other sizes
from that scale.

Also, don't worry about preventing collisions. Shapes can
overlap, it's fine. I'll just see where they run into each other.
It should be pretty free-form.
