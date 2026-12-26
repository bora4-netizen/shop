# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Server auth configuration

Admin identity is server-only and is never bundled into the client. Configure the API with:

- `ADMIN_EMAIL` — email used to seed the initial admin account
- `ADMIN_PASSWORD` — password used to seed the initial admin account
- `DB_PATH` — optional SQLite file location

Configure both admin variables in the hosting provider's secret/environment settings. At startup, the app synchronizes these credentials to the seeded admin account, including its password, so changing `ADMIN_PASSWORD` resets that account's password. The configured email must not belong to a customer account. Keep the database volume persistent and do not put admin credentials in client-side variables.

If the admin variables are not set, assign `role = 'admin'` directly to a row in the `users` table. Never expose these values with a `VITE_`, `NEXT_PUBLIC_`, or `REACT_APP_` prefix. Every `/api/admin/*` route requires an authenticated session whose `role` is `admin`; anyone else receives `403 Forbidden`.
