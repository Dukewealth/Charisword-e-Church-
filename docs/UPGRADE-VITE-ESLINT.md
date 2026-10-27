# Vite 8 + ESLint 9 upgrade (`chore/vite6-eslint9`)

## What changed

| Before | After |
|--------|--------|
| Vite 5.4 | **Vite 8.3** |
| `@vitejs/plugin-react` 4.x | **6.x** (requires `legacy-peer-deps`; see `.npmrc`) |
| ESLint 8 + `.eslintrc.cjs` | **ESLint 9** + `eslint.config.js` |
| `eslint-plugin-react-hooks` 4.x | **5.2** (classic rules; v7 adds React Compiler lint rules that flag this codebase) |

`npm audit` reports **0 vulnerabilities** (dev-server advisories tied to Vite ≤6 are resolved).

## Commands

```bash
npm ci          # respects .npmrc legacy-peer-deps
npm run lint
npm run build
```

## Follow-ups (optional)

- Move to `eslint-plugin-react-hooks` v7 once React Compiler rules are addressed file-by-file.
- Bump React 19 when you want concurrent features; not required for this toolchain upgrade.
