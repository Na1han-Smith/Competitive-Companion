# Companion Server

Backend API for the Competitive Companion study app. Runs on the UC VM
(`companion-vm`, `<vm-ip>`) behind nginx on port 443.

## Architecture

```
React Native app (on participant phones)
        │  HTTPS
        ▼
     nginx (443, holds TLS cert)  ──►  this Node/Express app (127.0.0.1:3000)
                                              │
                                              ├─ SQLite file (step data, groups)   [Phase 2]
                                              └─ LLM API calls (companion messages) [Phase 2]
```

The app repo and this server repo are separate on purpose: the app is built
into an APK/IPA installed on phones; this server is deployed to the VM.

## Run locally (for development)

```bash
npm install
npm start
# http://127.0.0.1:3000/health
```

## Deploy to the VM

First time only — replace the hand-made folder with a git clone:

```bash
ssh companion-vm
sudo systemctl stop companion
rm -rf ~/companion-server
git clone <your-repo-url> ~/companion-server
cd ~/companion-server
npm install
cp .env.example .env      # then edit .env with real values
sudo systemctl start companion
```

Every deploy after that:

```bash
ssh companion-vm
cd ~/companion-server
git pull
npm install               # only needed if dependencies changed
sudo systemctl restart companion
```

## Notes

- The app binds to `127.0.0.1` only; nginx is the public entry point.
- Never commit `.env` or the SQLite files (see `.gitignore`).
- systemd keeps the service running and restarts it after the weekly reboot.
