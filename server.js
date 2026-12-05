const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const players = new Map();
const clean = (s, max = 18) => String(s || "").replace(/[<>]/g, "").trim().slice(0, max);

io.on("connection", socket => {
  socket.on("join", rawName => {
    const name = clean(rawName, 18) || "Player";
    players.set(socket.id, {
      id: socket.id, name, x: Math.random() * 5 - 2.5, z: Math.random() * 5 - 2.5,
      color: ["#37b8ff", "#ffb347", "#8be28b", "#d69cff"][Math.floor(Math.random()*4)],
      hp: 100
    });
    socket.emit("welcome", { id: socket.id });
    io.emit("players", [...players.values()]);
    io.emit("chat", { name: "SERVER", text: `${name} joined the server`, system: true });
  });

  socket.on("move", data => {
    const p = players.get(socket.id);
    if (!p || !data) return;
    p.x = Math.max(-22, Math.min(22, Number(data.x) || 0));
    p.z = Math.max(-22, Math.min(22, Number(data.z) || 0));
    io.emit("playerMoved", { id: socket.id, x: p.x, z: p.z });
  });

  socket.on("chat", raw => {
    const p = players.get(socket.id);
    const text = clean(raw, 180);
    if (p && text) io.emit("chat", { name: p.name, text });
  });

  socket.on("attack", data => {
    const p = players.get(socket.id);
    if (!p) return;
    const target = players.get(clean(data && data.target, 80));
    if (!target || target.id === p.id) return;
    target.hp = Math.max(0, target.hp - 10);
    io.emit("hit", { attacker: p.name, targetId: target.id, targetName: target.name, hp: target.hp, weapon: clean(data.weapon, 12) });
    if (target.hp === 0) {
      target.hp = 100;
      io.emit("chat", { name: "SERVER", text: `${target.name} was respawned`, system: true });
    }
    io.emit("players", [...players.values()]);
  });

  // WebRTC voice signaling: audio itself is peer-to-peer, server only relays setup messages.
  socket.on("voiceOffer", data => io.to(data.to).emit("voiceOffer", { from: socket.id, offer: data.offer }));
  socket.on("voiceAnswer", data => io.to(data.to).emit("voiceAnswer", { from: socket.id, answer: data.answer }));
  socket.on("voiceIce", data => io.to(data.to).emit("voiceIce", { from: socket.id, candidate: data.candidate }));

  socket.on("disconnect", () => {
    const p = players.get(socket.id);
    if (p) io.emit("chat", { name: "SERVER", text: `${p.name} left the server`, system: true });
    players.delete(socket.id);
    io.emit("players", [...players.values()]);
  });
});

server.listen(PORT, () => console.log(`VoxelCraft starter running on ${PORT}`));
