# Known issues and limitations

## Limitations

- The village is a blockout: repeated building parts, simple surfaces, no interiors.
- The character is a stand-in built from simple shapes.
- Backed against a wall, the camera moves very close and the character is hidden.
- Changing graphics quality applies antialiasing only after reloading the page.
- There is no sound, no NPCs, no animals and no vehicles yet.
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
- [ ] Pause, change graphics, resume
- [ ] Switching apps and returning leaves the game paused
- [ ] Pause → "Show performance numbers": screenshot it on Low and Medium after 2 minutes

When reporting a problem, send a screenshot, the phone model and what you were doing.
