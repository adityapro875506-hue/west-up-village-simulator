# Known issues and limitations

## Limitations

- The character is stylised low-poly and has no jump clip (the walk or idle pose plays in the air).
- Buildings are still box-based and exterior only.
- All people share one male model; there are no women or children, and no conversations.
- Walking villagers follow fixed lines and can be walked through (they stop when you are near).
- Tractor, motorcycle and car cannot be driven; the cattle do not move.
- The buffalo is a dark copy of the cow model.
- The pond steps read as flat slabs from above.
- The pond has a plain circular edge, and reflects the sky only.
- Backed against a wall, the camera moves very close and the character is hidden.
- Antialiasing and texture size change only after reloading the page.
- A failed texture or cow download falls back at build time (drawn textures, no cattle).
- There is no sound yet.
- No `package-lock.json`, so indirect dependency versions can differ between builds.
- Frame rate, heat, battery use and memory on Android are unmeasured.

## Android test checklist

Open the game in Chrome and tick each line.

- [ ] Loads with no error text on screen
- [ ] "Enter" starts; the screen turns landscape or works as it is
- [ ] Left thumb walks in every direction; letting go stops
- [ ] Right thumb turns the camera while walking
- [ ] Pinch zooms; Run toggles; Jump works
- [ ] Walls, poles and trees block; steps can be climbed
- [ ] Clay pots and crates can be pushed
- [ ] Walking into the pond goes down and back up
- [ ] Camera does not show the inside of buildings
- [ ] Page does not scroll or zoom while playing
- [ ] Pause, change graphics and time of day, resume
- [ ] The character walks and runs without sliding or facing backwards
- [ ] Switching apps and returning leaves the game paused
- [ ] Pause → "Show performance numbers": screenshot it on Low and Medium after 2 minutes

When reporting a problem, send a screenshot, the phone model and what you were doing.
