# VyaparSetu — Interactive demo

[Open VyaparSetu](https://vyaparsetu1.netlify.app)

VyaparSetu is built around an existing shop's workflow rather than as an open-registration product. A dedicated demo account lets visitors explore and try the application with fictional records in a separate shared demonstration workspace.

## Try the demo

1. Select **Try interactive demo** on the landing page.
2. The designated demo email is already filled in. If a public demo login has been enabled, choose **Use demo password**; otherwise request the demo password from the project owner.
3. Select **Open demo workspace**. Look for the **Demo Mode** indicator in the sidebar.
4. Try the features with fictional sample records only. Changes affect the shared demonstration workspace.

## Demo access configuration

The existing `VITE_DEMO_API_BASE_URL` and `VITE_DEMO_OWNER_EMAIL` settings must point to the designated demo service and account. Demo login is disabled when a separate API address is not configured.

Optional: if the demo password is deliberately public and serves only the isolated demo account, configure `VITE_DEMO_PUBLIC_PASSWORD` in the frontend build environment. This enables **Use demo password**. Every `VITE_*` value is embedded in the public browser bundle; this must never be an owner's password, secret, or production credential. Leave it unset if demo login is private. No credentials are committed to this repository.

Before publishing open access, verify server-side separation of the production and demo databases, users and authentication secrets. Client-side routing and labels are not authorization boundaries.

## Review checklist

- Sign in to the demo and check the banner on all workspace pages and after a refresh.
- Verify demo mode with the app's dedicated demo account only; use fictional information.
- Log out and confirm owner sign-in has a separate, blank form and no demo indicator.
- Verify demo access is disabled if its API is missing or identical to the main API.
- Test mobile layout and navigation without entering real shop data.

Run API routing unit tests with `cd frontend && node --test tests/demoRouting.test.js`.
