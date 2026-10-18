# VyaparSetu

A MERN application for seed and crop-care shops. The owner workspace covers customers and udhaar, staff attendance and salary, products, suppliers, seasons, supplier receipts, manual stock observations, and reports. A separate demo account is routed to a separate API and database so it can be shown without exposing the shop database.

## Deployment layout

- **Frontend:** Netlify static site from `frontend/`.
- **Main API:** Render web service from `backend/`, connected to the existing shop database.
- **Demo API:** A second Render web service from the same `backend/` folder, connected to the demo database.
- **Database:** MongoDB Atlas. Keep the shop and demo databases separate.

The login email selects the API in the frontend. The demo owner email is public configuration; database credentials and JWT secrets belong only in the backend service settings.

## Requirements for local development

- Node.js 22 or newer.
- MongoDB Atlas connection strings for the main and demo databases.

Install dependencies in each app folder:

```powershell
cd backend
npm ci
cd ..\frontend
npm ci
```

### Backend environment

Copy `backend/.env.example` to `backend/.env` and fill in local values. Never commit either file. The backend reads `MONGO_URI`, `JWT_SECRET`, and `JWT_EXPIRES_IN`. `PORT` defaults to 5000 locally; the hosting provider supplies it in deployment. `FRONTEND_URL` is the exact deployed website origin, without a trailing path. Multiple origins may be comma-separated.

Start the local API from `backend/`:

```powershell
npm run dev
```

### Frontend environment

Copy `frontend/.env.example` to `frontend/.env.local` and set the local API addresses and demo owner email. The main API is typically `http://localhost:5000/api`; the demo API is typically `http://localhost:5001/api`.

Start the frontend from `frontend/`:

```powershell
npm run dev
```

For production, set the same three `VITE_` variables in Netlify before building. These values are embedded in the public browser bundle; never put secrets in them.

## Data safety before deployment

1. Back up the current shop database before changing connection strings or deployment settings.
2. The previous main connection string had no database path and connected to Atlas's `test` database. If that is still where the shop records are, keep the main service URI pointed at `test`. Changing the URI path to another name does not move data; it points the app to a different database.
3. The demo database should be named `vyaparsetu_demo` (or another name containing `demo`, as required by the demo seed script's safety check).
4. If the main database already contains the owner and shop data, connect to that database; do not run the owner-creation script against it. On an empty main database only, create the owner once with `scripts/createOwner.js` after confirming its `MONGO_URI` targets the intended database.
5. If the demo database is empty, configure `backend/.env.demo` with the demo database and demo owner credentials, verify the database name, then run `node scripts/seedDemo.js` from `backend/`. The script reads `backend/.env.demo` and refuses a database whose name does not include `demo`.
6. Do not use real customer, staff, or financial records in the college demo database.

The app currently performs receipt OCR in the browser. It does not upload or save the receipt image, so no image-storage service is configured here.

## Push this project to a private GitHub repository

The root `.gitignore` excludes environment files, dependencies, and build output. Before the first push, inspect the staged file list and make sure no `.env`, `.env.demo`, password, MongoDB URI, or JWT secret is included.

From PowerShell:

```powershell
cd E:\VyaparSetu
git init -b main
git add .
git status --short
```

Review `git status --short`. If it shows any actual environment file or secret, stop and remove it from the staged list before continuing. Then commit:

```powershell
git commit -m "Prepare VyaparSetu for deployment"
```

On GitHub, create a **private, empty** repository named `VyaparSetu` (do not initialize it with a README, license, or .gitignore). Copy its HTTPS repository URL, then run:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the URL with the one GitHub shows for your repository. Do not put a GitHub access token in the URL. After this first push, future updates are `git add .`, `git commit -m "Describe the change"`, and `git push`.

## Deploy the APIs on Render

Create two Render **Web Services** connected to the private GitHub repository. For each service use:

- Root directory: `backend`
- Build command: `npm ci`
- Start command: `npm start`
- Health check path: `/`
- Set `NODE_ENV` to `production`.

For the **main API**, configure `MONGO_URI` to the existing shop database. For the **demo API**, configure `MONGO_URI` to `vyaparsetu_demo`. Each service also needs its own long, random `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, and `FRONTEND_URL` set to the Netlify site origin (for example, `https://your-site.netlify.app`). If you use a custom Netlify domain, include that origin as well. Never set `PORT` yourself on Render.

Copy the public HTTPS URL Render assigns to each API. The root endpoint (`https://...onrender.com/`) should return `VyaparSetu API is running`.

In MongoDB Atlas, add the Render service's outbound IP ranges to the database project's IP Access List. Prefer a restricted range rather than `0.0.0.0/0`. Use a database user with a strong password and only the needed database permissions.

## Deploy the frontend on Netlify

The root `netlify.toml` configures Netlify to build `frontend/`, publish `frontend/dist`, and serve the single-page app correctly. Import the private GitHub repository into Netlify and set these environment variables for the **production** deploy:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | Main Render API URL plus `/api` |
| `VITE_DEMO_API_BASE_URL` | Demo Render API URL plus `/api` |
| `VITE_DEMO_OWNER_EMAIL` | Exact email of the demo owner |

For example, the API value ends in `/api`; do not add a trailing slash after it. Redeploy after setting or changing these build variables.

## Deployment smoke check

1. Open the public Netlify URL on a computer and a phone. Do not use `localhost` in deployed settings.
2. Sign in with the demo credentials and confirm demo records load.
3. Log out, sign in with the owner credentials, and confirm the shop records load.
4. Create a clearly named temporary record in the demo account and confirm it is absent from the owner account.
5. Try a key read/write workflow, refresh, and repeat both sign-ins to confirm the correct API is selected each time.
6. Confirm the Render root URL responds and check service logs if an API request fails.

For a college presentation, share only the demo credentials. Free Render web services sleep after inactivity, so the first request may take about a minute. Use a paid backend service for dependable day-to-day shop operations.
