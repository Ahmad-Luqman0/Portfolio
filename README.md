# Ahmad Luqman, Portfolio

My personal portfolio: a data scientist's work told through one 3D scene. Thousands of glowing points reshape as you scroll, forming a picture of each project while the camera flies to a new angle.

| Section | What the points become |
|---|---|
| Opening | Clusters of raw data that you can drag to spin |
| Smart Content Moderation Platform (Final Year Project) | A speech waveform, with the flagged stretch in amber |
| Stealth Employee Monitoring System (Final Year Project) | A screen beside bars of productive, neutral and wasted time |
| WorkNest | Floor plans of two co-working sites, with door devices and network links |
| Electric Load Forecasting | Electricity demand across hours and days, as a surface |
| Car Counting and Plate Recognition | A road, its counting line and the cars crossing it |
| Experience | A spiral timeline |

The page also lists my other GitHub projects, skills, education and contact details, and lets visitors download my CV.

## Built with

- [Three.js](https://threejs.org) for the scene: one point cloud whose shapes are generated in code, a custom shader for the morph between shapes, and bloom for the glow
- [Vite](https://vite.dev) and TypeScript
- Schibsted Grotesk, served with the site

There are no models or images to download, so the page stays light. The 3D code loads after the text, phones get fewer points, and visitors who have reduced motion turned on see each shape without the movement.

## Run it locally

```bash
npm install
npm run dev       # development server
npm run build     # production build in dist/
npm run preview   # serve the build
```

## Project layout

| Path | What it holds |
|---|---|
| `index.html` | All page content |
| `src/shapes.ts` | The shape for each section, generated as points |
| `src/scene.ts` | The Three.js scene: morphing, camera moves, dragging and glow |
| `src/main.ts` | Connects the page sections to the scene |
| `src/style.css` | Page styling |
| `public/` | The CV and the site icon |

## Contact

[LinkedIn](https://linkedin.com/in/ahmad-luqman0) · [ahmadluqman205@gmail.com](mailto:ahmadluqman205@gmail.com) · [GitHub](https://github.com/Ahmad-Luqman0)
