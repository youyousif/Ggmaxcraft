const socket = io();
const $ = id => document.getElementById(id);
let myId = null, myName = "Player", weapon = "Sword", players = new Map(), keys = {};
let scene, camera, renderer, clock, localMesh, moveTimer = 0;
const remoteMeshes = new Map();
const peerConnections = new Map();
let localStream = null;

$("joinBtn").onclick = () => {
  myName = $("nameInput").value.trim().slice(0,18) || "Player";
  socket.emit("join", myName);
  $("joinScreen").classList.add("hidden");
  $("game").classList.remove("hidden");
  startWorld();
};
socket.on("welcome", d => myId = d.id);
socket.on("players", list => {
  const old = new Set(players.keys()); players = new Map(list.map(p => [p.id,p]));
  $("online").textContent = `${list.length} online`; $("count").textContent = list.length;
  $("playersList").innerHTML = list.map(p => `<div class="player"><b>${escapeHtml(p.name)}${p.id===myId?" (you)":""}</b><span class="hp">${p.hp}♥</span></div>`).join("");
  for (const p of list) if (p.id !== myId && !remoteMeshes.has(p.id)) addRemote(p);
  for (const id of old) if (!players.has(id)) { removeRemote(id); closePeer(id); }
});
socket.on("playerMoved", d => {
  const p = players.get(d.id); if(p){p.x=d.x;p.z=d.z;}
  const m=remoteMeshes.get(d.id); if(m){m.position.x=d.x;m.position.z=d.z;}
});
socket.on("chat", m => {
  const div=document.createElement("div"); div.className="msg"+(m.system?" system":"");
  const name=document.createElement("strong"); name.textContent=m.name+": ";
  div.append(name,document.createTextNode(m.text)); $("chatLog").append(div); $("chatLog").scrollTop=$("chatLog").scrollHeight;
});
socket.on("hit", d => addMessage("SERVER", `${d.attacker} hit ${d.targetName} with ${d.weapon}`, true));

function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function addMessage(name,text,system=false){socket.emit("chat", `/ ${text}`);}
$("chatForm").onsubmit=e=>{e.preventDefault();const v=$("chatInput").value.trim();if(v){socket.emit("chat",v);$("chatInput").value="";}};
document.querySelectorAll(".weapon").forEach(b=>b.onclick=()=>{weapon=b.dataset.weapon;document.querySelectorAll(".weapon").forEach(x=>x.classList.toggle("selected",x===b));});
$("attackBtn").onclick=attack;
function attack(){
  let nearest=null, dist=4;
  for(const p of players.values()){if(p.id===myId)continue;const d=Math.hypot(p.x-localMesh.position.x,p.z-localMesh.position.z);if(d<dist){dist=d;nearest=p;}}
  if(nearest) socket.emit("attack",{target:nearest.id,weapon});
  else {const b=$("attackBtn");b.textContent="NO TARGET";setTimeout(()=>b.textContent="ATTACK",650);}
}

function startWorld(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x8bc7e8);scene.fog=new THREE.Fog(0x8bc7e8,25,65);
  camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,100);camera.position.set(0,8,10);
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);document.getElementById("game").appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x526b45,2));
  const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(8,15,6);scene.add(sun);
  const ground=new THREE.Mesh(new THREE.BoxGeometry(60,1,60),new THREE.MeshLambertMaterial({color:0x5d9d49}));ground.position.y=-.6;scene.add(ground);
  const blockMat=new THREE.MeshLambertMaterial({color:0x438b42});
  for(let i=0;i<180;i++){const x=Math.random()*55-27.5,z=Math.random()*55-27.5;if(Math.hypot(x,z)<4)continue;const h=.5+Math.random()*1.5;const block=new THREE.Mesh(new THREE.BoxGeometry(1,h,1),blockMat);block.position.set(x,h/2-.1,z);scene.add(block);}
  for(let i=0;i<24;i++){const x=Math.random()*46-23,z=Math.random()*46-23;const trunk=new THREE.Mesh(new THREE.BoxGeometry(.45,2,.45),new THREE.MeshLambertMaterial({color:0x705035}));trunk.position.set(x,1,z);scene.add(trunk);const leaves=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshLambertMaterial({color:0x27723c}));leaves.position.set(x,2.7,z);scene.add(leaves);}
  localMesh=makePlayer(0x238be8);localMesh.position.set(0,0,0);scene.add(localMesh);
  clock=new THREE.Clock();animate();
  addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
}
function makePlayer(color){const g=new THREE.Group();const mat=new THREE.MeshLambertMaterial({color});const body=new THREE.Mesh(new THREE.BoxGeometry(.65,1,.35),mat);body.position.y=1.15;g.add(body);const head=new THREE.Mesh(new THREE.BoxGeometry(.55,.55,.55),new THREE.MeshLambertMaterial({color:0xf0c99c}));head.position.y=1.95;g.add(head);return g;}
function addRemote(p){const m=makePlayer(p.color||0xffaa33);m.position.set(p.x,0,p.z);scene.add(m);remoteMeshes.set(p.id,m);}
function removeRemote(id){const m=remoteMeshes.get(id);if(m){scene.remove(m);remoteMeshes.delete(id);}}
function animate(){
  requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);
  let dx=0,dz=0;if(keys.w||keys.ArrowUp)dz-=1;if(keys.s||keys.ArrowDown)dz+=1;if(keys.a||keys.ArrowLeft)dx-=1;if(keys.d||keys.ArrowRight)dx+=1;
  if(dx||dz){const len=Math.hypot(dx,dz);localMesh.position.x+=dx/len*6*dt;localMesh.position.z+=dz/len*6*dt;localMesh.position.x=Math.max(-22,Math.min(22,localMesh.position.x));localMesh.position.z=Math.max(-22,Math.min(22,localMesh.position.z));moveTimer+=dt;if(moveTimer>.08){socket.emit("move",{x:localMesh.position.x,z:localMesh.position.z});moveTimer=0;}}
  camera.position.x=localMesh.position.x;camera.position.z=localMesh.position.z+8;camera.position.y=7;camera.lookAt(localMesh.position.x,1,localMesh.position.z);
  renderer.render(scene,camera);
}
addEventListener("keydown",e=>{keys[e.key]=true;});addEventListener("keyup",e=>{keys[e.key]=false;});
document.querySelectorAll("[data-move]").forEach(b=>{
  const k={forward:"w",back:"s",left:"a",right:"d"}[b.dataset.move];
  b.addEventListener("pointerdown",e=>{e.preventDefault();keys[k]=true;});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false));
});

// Basic peer-to-peer voice chat. HTTPS and microphone permission are required.
const rtcConfig={iceServers:[{urls:"stun:stun.l.google.com:19302"}]};
async function startVoice(){
  localStream=await navigator.mediaDevices.getUserMedia({audio:true});
  for(const p of players.values()) if(p.id!==myId) await makeOffer(p.id);
  $("voiceBtn").textContent="🎙 Voice: On";
}
async function makeOffer(id){
  if(peerConnections.has(id)||!localStream)return;
  const pc=new RTCPeerConnection(rtcConfig);peerConnections.set(id,pc);
  localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));
  pc.onicecandidate=e=>{if(e.candidate)socket.emit("voiceIce",{to:id,candidate:e.candidate});};
  pc.ontrack=e=>playAudio(e.streams[0],id);
  const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voiceOffer",{to:id,offer});
}
function playAudio(stream,id){let a=document.getElementById("audio-"+id);if(!a){a=document.createElement("audio");a.id="audio-"+id;a.autoplay=true;document.body.appendChild(a);}a.srcObject=stream;}
function closePeer(id){const pc=peerConnections.get(id);if(pc)pc.close();peerConnections.delete(id);const a=document.getElementById("audio-"+id);if(a)a.remove();}
socket.on("voiceOffer",async d=>{if(!localStream)return;const pc=new RTCPeerConnection(rtcConfig);peerConnections.set(d.from,pc);localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));pc.onicecandidate=e=>{if(e.candidate)socket.emit("voiceIce",{to:d.from,candidate:e.candidate});};pc.ontrack=e=>playAudio(e.streams[0],d.from);await pc.setRemoteDescription(d.offer);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voiceAnswer",{to:d.from,answer});});
socket.on("voiceAnswer",async d=>{const pc=peerConnections.get(d.from);if(pc)await pc.setRemoteDescription(d.answer);});
socket.on("voiceIce",async d=>{const pc=peerConnections.get(d.from);if(pc&&d.candidate)try{await pc.addIceCandidate(d.candidate);}catch(e){}});
$("voiceBtn").onclick=async()=>{
  try{if(!localStream){if(!navigator.mediaDevices?.getUserMedia)throw Error("Voice needs HTTPS and microphone support");await startVoice();}
  else{localStream.getTracks().forEach(t=>t.stop());localStream=null;for(const id of peerConnections.keys())closePeer(id);$("voiceBtn").textContent="🎙 Voice: Off";}}
  catch(e){alert("تعذر تشغيل المايك. افتح الموقع عبر HTTPS واسمح باستخدام المايك.");}
};