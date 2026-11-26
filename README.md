# Orange Octopus Jim

Website for Orange Octopus Jim: a single page with links to the band's music and socials over an animated shader background. The background reacts to the music when sound is turned on.

Built with React, TypeScript, Vite, Tailwind and react-three-fiber.

## Development

```sh
npm install
npm run dev      # start the dev server
npm run lint
npm run build    # type-check and build to dist/
```

## Layout

- `src/App.tsx`: page layout and links. Each social icon is positioned over the artwork using percentages in `socialLinks`.
- `src/Background.tsx`: full-screen shader canvas, plus audio playback. The audio goes through an AudioWorklet (`src/audioWorkletScript.js`) that measures volume.
- `src/shaders/`: GLSL for the background. The measured volume arrives as the `intensity` uniform.
- `public/ladybug.m4a`: the track that plays.

## Deployment

Every push to `main` is built and deployed to GitHub Pages by `.github/workflows/deploy.yml`.
