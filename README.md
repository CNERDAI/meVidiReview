# meVidiReview

A web app for timestamped video feedback across productions.

## Database setup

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
