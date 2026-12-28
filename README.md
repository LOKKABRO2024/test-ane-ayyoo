# Street Legends • multiplayer browser edition

This package runs the game and 2–5 player rooms on one Node.js server. GitHub stores the project. A GitHub Pages front end is optional.

## Deploy from GitHub

1. Create an empty repository at https://github.com/new. Private works for the single-server setup. Confirm you can distribute the car models, music and other assets before publishing.
2. Extract the ZIP. Upload the contents of Racing-X-GitHub to the repository root. Drag the docs folder and root files together into GitHub's Upload files page. Keep the game0.bin through game3.bin files in docs. Commit to main. Never upload player saves, credentials or keys.
3. At https://dashboard.render.com select New → Blueprint, connect GitHub and select your repository. Review the free web service in render.yaml and deploy. Alternatively choose New → Web Service, Node runtime, build command `node --check server.cjs`, start command `node server.cjs`, one instance. Review any charges before accepting.
4. Open the assigned HTTPS address. The /health path should say online. Open the main address in Chrome or Edge. Continue as guest or create a local profile. Choose Multiplayer → Create Room. Give friends the same game URL and the six-character code. They choose Join. With two to five drivers the host can choose any of the 100 solo courses, including Galle Sprint, or one of three open-city races. Select Start Race. Road races use the solo course and checkpoints with human opponents, separate podium rewards and no career unlocks. All players enter the countdown automatically. Free Roam is optional. From free roam, open Race Lobby using the room code.

An idle free service may sleep. Let it wake before creating rooms. Restarting clears rooms. Browsers download about 69 MB at launch. The single-server option has the fewest setup steps.

## Optional github.io address

After deploying the web service, edit docs/index.html on GitHub. Replace https://YOUR-SERVICE.onrender.com with the assigned HTTPS origin. In Render add PAGES_ORIGIN with your Pages origin, for example https://myname.github.io without a project path or trailing slash. Redeploy the server.
In GitHub Settings → Pages choose Deploy from a branch, main and /docs. Open the address GitHub displays. Pages may require a public repo or a paid GitHub plan. Pages sites can be public even for private repositories. The server must stay running for multiplayer.

## Storage and security

Default settings use browser saves and guest rooms. Use the same browser and website address to resume. To enable account registration mount a persistent writable disk on the server, set SAVE_DIR to the mount directory and redeploy. Persistent storage may cost extra. Back it up privately. HTTPS is essential. No email verification or password recovery. Use unique game passwords. Leave PAGES_ORIGIN unset for the single-server setup. A Pages origin is shared by all projects under that username so only use one you trust.

This casual game trusts driver-reported positions. Share with trusted friends. For a larger launch add abuse protection and server-side race validation. Keep exactly one service instance because rooms use memory.

## Local test

Run `node server.cjs` using Node 22 and visit http://localhost:8080. No npm dependencies. For local guest play on a trusted LAN use the host's LAN address. Never expose the development HTTP port directly to the internet.

Music by Infraction • Training Day. LOKKA BRO DEV.
