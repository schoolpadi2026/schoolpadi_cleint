# SchoolPadi frontend demo

SchoolPadi is a React 19 application built with TanStack Start, TanStack Router, Vite and Tailwind CSS. The application uses realistic demonstration records stored in the current browser's localStorage. It does not connect to a database, authenticate users securely, send email, upload files remotely, or process real payments.

## Run locally

```bash
npm install
npm run dev
```

The proprietor, teacher and parent demo accounts are shown on the login screen; they share password `SchoolpadiDemo123!`. Registration verification and simulated MFA use code `123456`. These credentials and flows are for interface demonstration only.

## Build and checks

```bash
npm run build
npm test
npm run lint
```

Use **Settings → School profile → Reset demo data** to restore the original sample records in this browser. Clearing this site's localStorage also resets the demo records and accounts.
