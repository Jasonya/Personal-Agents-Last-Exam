# What does not work, and why

Two kinds of reference look reasonable and do not work. Use the live original page, or an MHTML saved from a live
session of it.

## Comparing screenshots

Scoring from the pictures alone fails, whether the comparison is SSIM of edge maps, geometry guessed from ink
profiles (header height, content box, tile columns), or the correlation of row and column ink curves.

- At the resolution that survives differences in content, every modern page looks like every other: a header
  bar, a light background, a grid of cards. The signal that is left is the photographs, and the photographs are
  exactly what a rebuilt environment is not expected to reproduce.
- Geometry guessed from pixels is fragile. A hair of space under a logo bar moves the detected header edge by
  tens of pixels, so two pages with the same header measure differently.

The browser does not have to guess: it reports the boxes it laid out, and that is what `layout_facts.py` asks for.

## Using an Internet Archive snapshot as the reference

An archived copy of a modern site is a degraded page, so it makes a poor reference even when it is recent.

- Headers, card grids and content columns built by scripts often do not render in the archived copy at all.
- Cards whose images do not load collapse to a different size than on the live site.
- What survives are the generic facts every site shares, such as a centred column, 13-16 px body text and dark
  text on white, so unrelated pages agree on them too.
