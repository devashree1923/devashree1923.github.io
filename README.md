# Devashree — A World of Work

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
- **E:** discover a nearby location
- **World map:** travel directly to any section
- **Quest log / Skills:** open the portfolio content without exploring

On touch screens, use the on-screen movement pad and the map. If WebGL or the Three.js CDN is unavailable, the destination cards keep the portfolio content accessible.

## Update portfolio content

Edit `portfolio-data.js` to update the profile links, education, experience, projects, skills, achievements, or world locations. Project GitHub and demo links are only displayed when their fields contain real URLs. Keep unavailable project details empty.

The resume link expects `Devashree_Pravakar_Resume.pdf` beside `index.html`.

Live portfolio: [devashree1923.github.io/Devashree_Pravakar](https://devashree1923.github.io/Devashree_Pravakar/)
