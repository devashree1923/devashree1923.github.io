# Devashree — Software Engineering Portfolio

An interactive Three.js portfolio built as a static site. The world is rendered procedurally, so it has no model or texture downloads. Three.js is loaded from jsDelivr; serve the files over HTTP rather than opening `index.html` directly.

## Run locally

From this folder, run:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>. The site can also be hosted on GitHub Pages.

## Controls

- **WASD / arrow keys:** walk
- **Mouse drag:** rotate the camera; **wheel:** adjust camera distance
- **E:** open a nearby section
- **At Projects:** press **E** or choose **Strike** to use the samurai's katana and unlock the project section
- **World map:** travel directly to any section
- **Sections / Skills:** open portfolio content without exploring
- **Projects navigation:** open project details directly, without using the sword interaction

On touch screens, use the on-screen movement pad and the map. Choose **Skip exploration** or **View the simple portfolio** for a regular scrollable page. The direct URL is `/Devashree_Pravakar/?view=simple`. This view also opens automatically if WebGL or the Three.js CDN is unavailable.

## Update portfolio content

Edit `portfolio-data.js` to update the profile links, education, experience, projects, skills, achievements, or world locations. Project GitHub and demo links are only displayed when their fields contain real URLs. Keep unavailable project details empty.

The Resume links open the Google Drive file configured in `portfolio-data.js`.

Live portfolio: [devashree1923.github.io/Devashree_Pravakar](https://devashree1923.github.io/Devashree_Pravakar/)
