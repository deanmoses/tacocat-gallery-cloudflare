# Icons

Most icons are from [Entypo+](http://www.entypo.com), on its 20-unit grid: Create, Crop, Delete, Home, Login, Logout, Mask, Rename, Reorder (`swap`, turned upright and thickened), Unpublished, Upload and Waiting.

The rest come from elsewhere, on larger grids: Cancel, Edit, Next, Prev, Return, Save, Search and the stars. Play and Date are drawn by hand, Date on the Entypo grid.

An icon is a path and two facts about it:

- **`viewBox` is the bounds of the glyph**, with no space around it. Padding or shifting it to place the glyph is what this rule replaces. `icons.svelte.test.ts` fails an icon whose box is not its glyph's, and its message gives the difference; the bounds of a new path are `getBBox()` of it in a browser's console.
- **`size` is the length of the glyph's longer side**, 1em unless the icon sets its own default, which is how one that looks heavy or light beside the others is corrected. A caller passes `size` to draw it larger.

`Icon.svelte` does the rest: it sizes the box from those two and centres it on the capital letters of the text beside it, both in a line of text and in a flex row. Nothing else positions an icon. The one exception is the play button, whose triangle looks off-centre when centred by its bounds, so `PlayButtonIcon.svelte` shifts it.
