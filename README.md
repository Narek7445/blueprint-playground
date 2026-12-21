# Blueprint Playground

A fullscreen, extensible tile-based sandbox for building interactive logic systems.

## Stack

- React 19 + TypeScript + Vite
- PixiJS rendering
- Zustand state management
- Zod validation
- Vitest

## Development

```bash
npm install
npm run dev
```

## Architecture

The engine separates item definitions, runtime behaviors, and rendering. Simple items are configuration-driven; advanced items can provide custom behavior and renderer modules. The initial foundation includes a camera-aware grid, zoom and pan, a registry-driven hotbar, item placement, selection, deletion, rotation, and a live inspector.

## Deployment

GitHub Actions builds and deploys the Vite app to GitHub Pages. The Vite base path is configured for `/blueprint-playground/`.
