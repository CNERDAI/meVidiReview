# meVidiReview

meVidiReview is a lightweight collaborative video review application. Teams can create productions, upload or attach videos, invite reviewers, and collect timestamped comments that sync with the video timeline.

## Features

- Production dashboards with search and team access control
- Direct video upload for local server-hosted files
- Google Drive-backed video playback for shared Drive files
- Timestamped comments with per-user timeline markers
- Activity feed that jumps to exact video moments
- Comment image attachments
- Role-based access for super admins, admins, members, and stakeholders
- Email invitations and production update notifications
- Basic AI summary/theme/revision-note endpoints ready for provider integration

## Tech Stack

- Frontend: React, React Router, Vite, Tailwind CSS
- Backend: PHP REST API
- Database: MySQL/MariaDB
- Mail: SendGrid API
- Storage: local uploads directory and optional Google Drive files

## Repository Layout

```text
backend/      PHP API, controllers, models, middleware, utilities
database/     Schema, seed data, and migration scripts
frontend/     React/Vite source application
uploads/      Runtime upload directory, ignored except for access rules
Artwork/      App artwork assets
```

## Requirements

- PHP 8.0 or newer with PDO MySQL and cURL enabled
- MySQL or MariaDB
- Node.js 20 or newer
- npm
- A web server that can route `/api/*` requests to `backend/api/index.php`

## Configuration

Create a local `.env` file from `.env.example`:

```bash
cp .env.example .env
```

Fill in the values for your local or hosted environment. Never commit `.env`, deployment scripts with credentials, API keys, database passwords, or private upload files.

Important settings:

- `APP_URL`: public base URL for the app
- `CORS_ORIGIN`: allowed frontend origin
- `MYSQL_*`: database connection
- `JWT_SECRET`: long random secret used to sign sessions
- `SENDGRID_*`: email delivery settings
- `GOOGLE_API_KEY` and `GOOGLE_CLIENT_ID`: optional Google Drive Picker/playback support

## Database Setup

Configure the MySQL connection in the deployment environment or in the app's private `.env` using `MYSQL_HOST`, `MYSQL_DB`, `MYSQL_USER`, and `MYSQL_PASSWORD`. Use the intended application database and keep its configuration out of source control.

Run `php backend/setup_db.php` from a server shell to initialize the schema and roles. On a new installation, create the first super administrator once. In Bash, use a unique password from your password manager:

```bash
read -rsp 'New administrator password: ' MEVIDIREVIEW_ADMIN_PASSWORD
printf '\n'
printf '%s\n' "$MEVIDIREVIEW_ADMIN_PASSWORD" | php backend/setup_db.php --create-admin=admin@example.com
unset MEVIDIREVIEW_ADMIN_PASSWORD
```

Replace the example email with your own administrator address. The command refuses to create a second initial administrator. Once setup is complete, additional administrators are managed through the app.

For an existing installation that used a previous default credential, replace it through your authorized administrator recovery process and revoke its sessions. Review any database credentials previously committed to the repository and rotate them if deployed. Re-running schema setup does not reset user passwords.

## Frontend Development

Install dependencies:

```bash
cd frontend
npm install
```

Run the development server:

```bash
npm run dev
```

Build production assets:

```bash
npm run build
```

The Vite build outputs to the repository-level `dist/` directory.

## Backend Development

The backend is plain PHP. For local development, serve the project with a PHP-capable web server and route API requests to:

```text
backend/api/index.php
```

Uploaded files are stored in the repository-level `uploads/` directory at runtime. The directory should be writable by the web server and should keep its `.htaccess` protection file.

## Using the App

1. Sign in as a super admin or admin.
2. Create a production from the dashboard.
3. Add team members or invitations.
4. Upload a supported video file or add a Google Drive video.
5. Open the review page.
6. Play or scrub the video.
7. Add comments at the current timestamp.
8. Click timeline markers or activity feed cards to jump between comments.
9. Use the email action to notify reviewers when new work is ready.

## Google Drive Videos

Google Drive videos should be shared so the app can stream them through the backend proxy. Configure Google API credentials in `.env`, and restrict the API key to your app domain in Google Cloud.

If a Drive file is private, users may need to grant Google access. Popup blockers can prevent the Google OAuth window from opening, so users should allow popups for the app domain when prompted.

## Deployment Notes

For shared hosting deployments:

1. Build the frontend with `npm run build`.
2. Upload the built frontend files to the public app directory.
3. Upload the backend PHP folders.
4. Upload a production `.env` file directly to the server, outside source control.
5. Ensure `uploads/` is writable and not overwritten during deployments.

Do not commit generated deployment scripts containing credentials.

## Public Repository Safety

This repository intentionally excludes:

- `.env`
- deployment scripts with credentials
- runtime uploads
- dependency directories
- private planning documents

Before publishing a fork or mirror, rotate any secrets that were ever committed to your own repository history and rewrite history if necessary.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
