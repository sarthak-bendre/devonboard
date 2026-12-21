# DevOnboard client

React (Vite) frontend for DevOnboard. See the main [README](../README.md) for the full project.

```powershell
Copy-Item .env.example .env   # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                   # http://localhost:5173 (the API must be running)
```

| Command           | Purpose                       |
| ----------------- | ----------------------------- |
| `npm run dev`     | Dev server with hot reload    |
| `npm run build`   | Production build into `dist/` |
| `npm run preview` | Serve the production build    |
| `npm run lint`    | ESLint                        |
