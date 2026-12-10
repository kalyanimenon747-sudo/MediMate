# MediMate

A React + Vite medication companion presentation app.

## Run on macOS

1. Install Node.js (LTS) if it is not already installed: https://nodejs.org/
2. Unzip this folder.
3. Open the `medimate-app` folder in VS Code.
4. In VS Code, choose **Terminal → New Terminal**.
5. Run:

   ```bash
   npm install
   npm run dev
   ```

6. Open the local address printed in the terminal, usually `http://localhost:5173`.

To create a production build:

```bash
npm run build
```

## Included features

- Create account and sign in
- Overview dashboard
- Add, edit and remove medicines
- Multiple reminder times per medicine
- Mark scheduled doses as Taken or Skipped
- Optional browser notification permission and in-app reminder messages
- Care circle contacts
- Activity reports and CSV export
- Editable profile
- Responsive layout for laptop and mobile

## Important limitations

This is a **presentation / learning application**, not a medical device. Data is stored in browser local storage and is not encrypted, backed up, or synchronized. Passwords are stored locally in plain text. Use fictional names and sample medication data only. Do not enter real patient or health information.

Reminder checks run only while the app is open. Browser notifications are best-effort and may not work if the browser is closed, the device sleeps, or operating-system/browser settings block them. Do not rely on this app for real medication reminders or care decisions.

For real deployment, replace local storage with a secure backend, proper password hashing and authentication, access controls, encrypted transport/storage, backups, privacy review, and tested notification infrastructure.
