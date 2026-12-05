# ggmaxcraft

A starter project for your browser-based voxel PvP game.

**Branding notice:** The project is named ggmaxcraft at the owner's request. You may add your own creator name and contact details before publishing.

## Included
- A simple 3D voxel-style arena (Three.js)
- Player names and live online-player list
- Multiplayer movement (Socket.IO)
- Text chat
- Basic PvP hit/respawn prototype with Sword, Mace, Spear and Axe selection
- Experimental peer-to-peer voice chat (WebRTC)

## Run on Replit
1. Create a new Node.js Replit project.
2. Upload/extract all files from this ZIP, keeping the `public` folder.
3. Open Shell and run `npm install`
4. Run `npm start`
5. Open the web preview. Deploy publicly over HTTPS for friends to join and for microphone access.

## Important
- This is an early starter, not a finished Minecraft clone.
- The microphone needs HTTPS, browser permission, and WebRTC support. Larger rooms may need a TURN server or a dedicated voice service.
- Multiplayer state is kept in server memory; restarting the server clears it.
- Combat is a prototype, not Minecraft-accurate weapon physics. Accounts, persistent profiles, inventory, matchmaking, anti-cheat, and robust server authority still need development.
- The project uses third-party libraries (Express, Socket.IO, Three.js). Their own licenses and terms still apply.
- A game title or copyright notice does not by itself establish legal ownership or trademark rights. Keep your original source files and records of your contributions, and check the relevant local rules before commercial publication.
