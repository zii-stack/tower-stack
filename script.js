/* ===================================================
   TOWER STACK 3D PREMIUM — script.js
   - Zero-Latency Input (Tanpa Delay di Layar/Tap)
   - Fisika Anti-Nembus (Swept Collision Detection)
   - Pantulan Logis Benda Padat & Gravitasi Kuat
   - Audio Engine Global (Anti Bug & Mute)
   =================================================== */
'use strict';

import * as THREE from 'three';

const SETTINGS = { sfx: true, vib: true, theme: 'cream' };
function saveSetting(k,v){ SETTINGS[k]=v; localStorage.setItem('ts_set_p_'+k, JSON.stringify(v)); }
function loadSettings(){ ['sfx','vib','theme'].forEach(k=>{ const v = localStorage.getItem('ts_set_p_'+k); if(v!==null) SETTINGS[k]=JSON.parse(v); }); }

// ─── MUSIC PLAYER ENGINE & AUDIO RESUME ───
let audioCtx = null, musicGain = null, sfxGain = null;
let musicPlaying = false, musicTimer = null, noteStep = 0;

const TRACKS = [
  { id: 'lofi', name: 'Lo-Fi Chill', tempo: 800 },
  { id: 'zen', name: 'Zen Ambient', tempo: 1500 },
  { id: 'dream', name: 'Dreamy Vibe', tempo: 1100 },
  { id: 'ocean', name: 'Ocean Waves', tempo: 1800 },
  { id: 'forest', name: 'Night Forest', tempo: 950 },
  { id: 'cosmic', name: 'Cosmic Journey', tempo: 1600 },
  { id: 'midnight', name: 'Midnight Stroll', tempo: 700 },
  { id: 'sunrise', name: 'Sunrise Echoes', tempo: 1200 }
];
let currentTrackIdx = parseInt(localStorage.getItem('ts_track_idx')) || 0;

document.addEventListener("visibilitychange", () => {
  if (!audioCtx) return;
  if (!document.hidden) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // Restart synthesizer if it should be playing but timer chain is dead
    if (musicPlaying && !musicTimer) {
      playSynthesizer();
    }
  }
});

function updateMusicUI() {
  const tName = TRACKS[currentTrackIdx].name;
  const status = musicPlaying ? '▶ PLAYING' : '⏸ PAUSED';
  if ($('ui-track-name')) $('ui-track-name').textContent = tName;
  if ($('ui-track-status')) {
    $('ui-track-status').textContent = status;
    $('ui-track-status').style.background = musicPlaying ? '#00e676' : '#ff1744';
    $('ui-track-status').style.color = '#000';
  }
  if ($('pause-track-name')) $('pause-track-name').textContent = tName;
  
  const btns = [$('ui-music-play'), $('pause-music-play')];
  btns.forEach(btn => {
    if(!btn) return;
    if(musicPlaying) { btn.textContent = '⏸ PAUSE MUSIC'; btn.classList.remove('paused'); }
    else { btn.textContent = '▶ PLAY MUSIC'; btn.classList.add('paused'); }
  });
}

window.initializeGameAudio = initializeGameAudio;
window.toggleMusicState = toggleMusicState;
window.nextTrack = nextTrack;
window.prevTrack = prevTrack;
window.startGame = startGame;
window.restartGame = restartGame;
window.goMenu = goMenu;
window.openSettings = openSettings;
window.closeSettings = closeSettings;
window.openAchievements = openAchievements;
window.closeAchievements = closeAchievements;
window.toggleSetting = toggleSetting;
window.setTheme = setTheme;
window.setDifficulty = setDifficulty;
window.togglePause = togglePause;
window.resumeGame = resumeGame;

function initializeGameAudio() {
  $('init-screen').classList.add('hidden');
  $('start-screen').classList.remove('hidden');

  if(!audioCtx){ 
    audioCtx = new (window.AudioContext||window.webkitAudioContext)(); 
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.25; musicGain.connect(audioCtx.destination); 
    sfxGain = audioCtx.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(audioCtx.destination);
  } else {
    musicGain.gain.value = 0.25;
  }
  
  musicPlaying = true;
  audioCtx.resume().then(() => {
    updateMusicUI();
    if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
    playSynthesizer();
  });
}

function toggleMusicState() {
  musicPlaying = !musicPlaying;
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
  
  if(musicPlaying && audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    musicGain.gain.setTargetAtTime(0.25, audioCtx.currentTime, 0.1);
    playSynthesizer();
  } else if (!musicPlaying && audioCtx && audioCtx.state === 'running') {
    musicGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1); 
  }
  updateMusicUI();
}

function nextTrack() { currentTrackIdx = (currentTrackIdx + 1) % TRACKS.length; localStorage.setItem('ts_track_idx', currentTrackIdx); changeTrackLogic(); }
function prevTrack() { currentTrackIdx = (currentTrackIdx - 1 + TRACKS.length) % TRACKS.length; localStorage.setItem('ts_track_idx', currentTrackIdx); changeTrackLogic(); }
function changeTrackLogic() { noteStep = 0; if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; } updateMusicUI(); if (musicPlaying) playSynthesizer(); }

function playSynthesizer() {
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
  if (!musicPlaying || !audioCtx) return;
  
  // When hidden, keep the chain alive — check again shortly
  if (document.hidden) {
    musicTimer = setTimeout(playSynthesizer, 300);
    return;
  }

  if (audioCtx.state !== 'running') {
      musicTimer = setTimeout(playSynthesizer, 300);
      return;
  }

  const t = audioCtx.currentTime;
  const track = TRACKS[currentTrackIdx];
  const osc = audioCtx.createOscillator();
  const env = audioCtx.createGain();
  osc.connect(env); env.connect(musicGain);

  let notes = []; let oscType = 'sine'; let attack = 0.5, decay = 3.0;
  switch(track.id) {
    case 'lofi': notes = [261.63, 293.66, 329.63, 392.00, 440.00]; oscType = 'sine'; attack = 0.2; decay = 2.5; break;
    case 'zen': notes = [196.00, 261.63, 293.66]; oscType = 'triangle'; attack = 1.0; decay = 4.0; break;
    case 'dream': notes = [329.63, 392.00, 493.88, 587.33]; oscType = 'sine'; attack = 0.8; decay = 3.5; break;
    case 'ocean': notes = [130.81, 196.00, 261.63]; oscType = 'sine'; attack = 2.0; decay = 5.0; break;
    case 'forest': notes = [220.00, 261.63, 329.63]; oscType = 'triangle'; attack = 0.5; decay = 2.0; break;
    case 'cosmic': notes = [440.00, 493.88, 587.33, 659.25]; oscType = 'sawtooth'; attack = 0.1; decay = 1.5; env.gain.value = 0.05; break;
    case 'midnight': notes = [164.81, 220.00, 246.94]; oscType = 'square'; attack = 0.3; decay = 2.5; env.gain.value = 0.02; break;
    case 'sunrise': notes = [261.63, 329.63, 392.00, 523.25]; oscType = 'sine'; attack = 0.6; decay = 3.0; break;
  }

  osc.type = oscType; 
  osc.frequency.value = notes[Math.floor(Math.random() * notes.length)] * (Math.random() > 0.8 ? 0.5 : 1);
  
  let maxGain = (oscType === 'sawtooth' || oscType === 'square') ? 0.1 : 0.4;
  env.gain.setValueAtTime(0, t); 
  env.gain.linearRampToValueAtTime(maxGain, t + attack); 
  env.gain.exponentialRampToValueAtTime(0.001, t + decay);
  
  osc.start(t); osc.stop(t + decay + 0.5);
  
  if (noteStep % 4 === 0) {
    const pad = audioCtx.createOscillator(), pEnv = audioCtx.createGain(); 
    pad.type = 'sine'; pad.frequency.value = notes[0] * 0.5;
    pad.connect(pEnv); pEnv.connect(musicGain); 
    pEnv.gain.setValueAtTime(0, t); 
    pEnv.gain.linearRampToValueAtTime(0.3, t + 1.0); 
    pEnv.gain.exponentialRampToValueAtTime(0.001, t + 4.0);
    pad.start(t); pad.stop(t + 4.5);
  }
  
  noteStep++;
  let nextDelay = track.tempo + (Math.random() * 200 - 100);
  musicTimer = setTimeout(playSynthesizer, nextDelay);
}

function sfx(type){
  if(!SETTINGS.sfx || !audioCtx || audioCtx.state !== 'running') return;
  try{ 
    const t=audioCtx.currentTime, o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.connect(g); g.connect(sfxGain);
    if(type==='place'){ 
      const baseFreq = 180 + Math.min(score * 10, 600);
      const f = baseFreq + (Math.random() * 40 - 20); 
      o.type='triangle'; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f*0.3,t+0.12); 
      g.gain.setValueAtTime(0.5,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.12); 
      o.start(t); o.stop(t+0.15); 
    }
    else if(type==='perfect'){ 
      [1, 1.25, 1.5, 2.0].forEach((m,i)=>{ 
        const o2=audioCtx.createOscillator(), g2=audioCtx.createGain(); o2.connect(g2); g2.connect(sfxGain); 
        o2.type='sine'; o2.frequency.value=440*m; 
        const d=t+i*0.05; 
        g2.gain.setValueAtTime(0,d); g2.gain.linearRampToValueAtTime(0.4,d+0.02); g2.gain.exponentialRampToValueAtTime(0.001,d+0.4); 
        o2.start(d); o2.stop(d+0.5); 
      }); 
    }
    else if(type==='over'){ 
      o.type='square'; o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(20,t+0.8); 
      g.gain.setValueAtTime(0.4,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.8); 
      o.start(t); o.stop(t+0.8); 
      
      const o3=audioCtx.createOscillator(), g3=audioCtx.createGain(); o3.connect(g3); g3.connect(sfxGain);
      o3.type='sawtooth'; o3.frequency.setValueAtTime(100,t); o3.frequency.exponentialRampToValueAtTime(10,t+0.8);
      g3.gain.setValueAtTime(0.3,t); g3.gain.exponentialRampToValueAtTime(0.001,t+0.8);
      o3.start(t); o3.stop(t+0.8);
    }
    else if(type==='click'){
       o.type='sine'; o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(300, t+0.05);
       g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t+0.05);
       o.start(t); o.stop(t+0.1);
    }
  }catch(_){}
}

function vibrate(pattern){ 
  if(SETTINGS.vib) { 
    try { 
      if (navigator.vibrate) navigator.vibrate(pattern); 
    } catch(_) {} 
  }
}

// ─── ACHV & SCORES ───
const ACH_DATA = [
  { id: 'first_step', icon: '🥉', title: 'Langkah Awal', desc: 'Mencapai skor 10.' },
  { id: 'stacker',    icon: '🏗️', title: 'Si Penumpuk', desc: 'Mencapai skor 30.' },
  { id: 'architect',  icon: '🏛️', title: 'Arsitek Handal', desc: 'Mencapai skor 50.' },
  { id: 'legend',     icon: '👑', title: 'Tower Legend', desc: 'Mencapai skor 100!' },
  { id: 'combo_3',    icon: '🔥', title: 'On Fire!', desc: '3 Perfect beruntun.' },
  { id: 'combo_7',    icon: '⚡', title: 'Dewa Presisi', desc: '7 Perfect beruntun.' },
];
let unlockedAch = JSON.parse(localStorage.getItem('ts_achievements_p')) || [];
function checkAchievements() {
  const reqs = [(s,c)=>s>=10, (s,c)=>s>=30, (s,c)=>s>=50, (s,c)=>s>=100, (s,c)=>c>=3, (s,c)=>c>=7];
  ACH_DATA.forEach((ach, i) => {
    if (!unlockedAch.includes(ach.id) && reqs[i](score, combo)) {
      unlockedAch.push(ach.id); localStorage.setItem('ts_achievements_p', JSON.stringify(unlockedAch));
      const toast = $('ach-toast'); toast.innerHTML = `${ach.icon} <b>${ach.title}</b> Terbuka!`; toast.classList.add('show');
      sfx('perfect'); setTimeout(() => toast.classList.remove('show'), 3500); renderAchievementsUI();
    }
  });
}
function renderAchievementsUI() {
  const container = $('ach-list-container'); if(!container) return; container.innerHTML = '';
  ACH_DATA.forEach(ach => {
    const isU = unlockedAch.includes(ach.id);
    const div = document.createElement('div'); div.className = `ach-item ${isU ? '' : 'locked'}`;
    div.innerHTML = `<div class="ach-icon">${isU ? ach.icon : '🔒'}</div><div class="ach-info"><div class="ach-title">${ach.title}</div><div class="ach-desc">${ach.desc}</div></div>`;
    container.appendChild(div);
  });
}

let currentDiff = localStorage.getItem('ts_diff_p') || 'easy';
const scores = { easy: JSON.parse(localStorage.getItem('ts_top_e_p')) || [0,0,0], medium: JSON.parse(localStorage.getItem('ts_top_m_p')) || [0,0,0], hard: JSON.parse(localStorage.getItem('ts_top_h_p')) || [0,0,0] };
function saveScore(newScore) { let list = scores[currentDiff]; list.push(newScore); list.sort((a,b) => b - a); scores[currentDiff] = list.slice(0, 3); localStorage.setItem('ts_top_' + currentDiff.charAt(0) + '_p', JSON.stringify(scores[currentDiff])); }
function updateLeaderboardUI() {
  const list = scores[currentDiff]; $('hs-1').textContent = list[0] || 0; $('hs-2').textContent = list[1] || 0; $('hs-3').textContent = list[2] || 0;
  const labels = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' }, colors = { easy: '#00e676', medium: '#ffea00', hard: '#ff1744' };
  if ($('lb-mode-label')) { $('lb-mode-label').textContent = labels[currentDiff]; $('lb-mode-label').style.background = colors[currentDiff]; $('lb-mode-label').style.color = '#000'; }
}
function setDifficulty(lvl) { currentDiff = lvl; localStorage.setItem('ts_diff_p', lvl); document.querySelectorAll('.diff-tab').forEach(b => b.classList.remove('active')); if ($('diff-'+lvl)) $('diff-'+lvl).classList.add('active'); updateLeaderboardUI(); }

// ─── CONFIG ───
const CFG = {
  BLOCK_H: 0.22, INIT_W: 3.0, INIT_D: 3.0, CAM_EASE: 0.08, TRAVEL: 4.5,
  SPEEDS: { slow:1.2, med:2.4, fast:3.8, turbo:5.2 },
  SPEED_WEIGHTS: [{key:'slow',w:15},{key:'med',w:50},{key:'fast',w:25},{key:'turbo',w:10}],
  PALETTE: [ '#FF1744', '#00E676', '#2979FF', '#FFEA00', '#D500F9', '#00E5FF', '#FF9100', '#1DE9B6', '#F50057', '#3D5AFE' ],
  THEMES: { 
    cream: { bg:0xffe66d, fog:0xffe66d }, 
    dark:  { bg:0x111111, fog:0x111111 }, 
    sky:   { bg:0x48dbfb, fog:0x48dbfb },
    neon:  { bg:0xff00ff, fog:0xff00ff },
    retro: { bg:0xff9900, fog:0xff9900 }
  }
};
function getDiffMult() { return currentDiff === 'easy' ? 0.65 : currentDiff === 'medium' ? 1.0 : 1.75; }
function getPerfectTolerance() { return currentDiff === 'easy' ? 0.08 : currentDiff === 'medium' ? 0.04 : 0.015; }
function getCutPenalty() { return currentDiff === 'easy' ? 1.0 : currentDiff === 'medium' ? 1.0 : 0.85; }
function randomSpeed(){ const mult = getDiffMult(); const pool = CFG.SPEED_WEIGHTS, total = pool.reduce((s,x)=>s+x.w,0); let r = Math.random()*total; for(const p of pool){ r-=p.w; if(r<=0) return { key:p.key, val:CFG.SPEEDS[p.key] * mult }; } return { key:'med', val:CFG.SPEEDS.med * mult }; }
const SPEED_LABELS={ slow:'🐢 SLOW', med:'⚡ NORMAL', fast:'🔥 FAST', turbo:'💀 TURBO' }, SPEED_COLORS={ slow:'#00e676', med:'#ffea00', fast:'#ff9100', turbo:'#ff1744' };

const $ = id => document.getElementById(id);
const scoreEl = $('score'), bestEl = $('best-score'), comboBadge = $('combo-badge'), comboText = $('combo-text'), goScreen = $('gameover-screen'), canvas = $('game-canvas'), pauseBtn = $('pause-btn'), pauseScreen = $('pause-screen');

// ─── THREE.JS ───
let scene, camera, renderer, animId;
function initThree(){
  const th = CFG.THEMES[SETTINGS.theme] || CFG.THEMES.cream; 
  scene = new THREE.Scene(); scene.background = new THREE.Color(th.bg); scene.fog = new THREE.Fog(th.fog, 15, 45);
  camera = new THREE.PerspectiveCamera(35, innerWidth/innerHeight, 0.1, 120); camera.position.set(6, 8, 10); camera.lookAt(0,0,0);
  renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha: false }); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth, innerHeight); 
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.AmbientLight(0xffffff, 0.95)); 
  const sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(8, 18, 8); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,far:60}); sun.shadow.bias=-0.0005; scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffffff, 0.4); rim.position.set(-6, 8, -5); scene.add(rim);
  window.addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
}

function applyTheme(t){ 
  const th = CFG.THEMES[t]; if(!scene) return; 
  scene.background.set(th.bg); scene.fog.color.set(th.fog); 
  document.body.className = t==='cream' ? '' : t; 
  ['cream','dark','sky','neon','retro'].forEach(k=>{ 
    const b=$('theme-'+k); if(b) b.classList.toggle('active', k===t); 
  }); 
}

// ─── GAME LOGIC ───
let stack=[], mover=null, debris=[], score=0, combo=0, active=false, isPaused=false, camY=0, camTargY=0, shakeT=0, colorIdx=0, spawnTimer = null; 
function getColor(i){ return CFG.PALETTE[i%CFG.PALETTE.length]; }
function makeBlock(w,d,hex){ const geo=new THREE.BoxGeometry(w,CFG.BLOCK_H,d); const mat=new THREE.MeshLambertMaterial({color:new THREE.Color(hex)}); const m=new THREE.Mesh(geo,mat); m.castShadow=m.receiveShadow=true; m.userData.isGameBlock = true; return m; }
function topBlk() { return stack[stack.length-1]; }
function topY() { return (stack.length - 1) * CFG.BLOCK_H; }

// ─── ZERO-LATENCY INPUT SYSTEM ───
// Sistem input yang bereaksi dalam 0 milidetik saat tersentuh
function handleTap(e) {
  if (e.target && (e.target.tagName === 'BUTTON' || e.target.closest('button') || e.target.closest('.toggle-track') || e.target.closest('.diff-tab'))) {
      sfx('click'); 
      return; // Biarkan UI berjalan normal
  }
  
  // Efek visual klik global
  let clientX = e.clientX || (e.touches && e.touches[0].clientX) || innerWidth/2;
  let clientY = e.clientY || (e.touches && e.touches[0].clientY) || innerHeight/2;
  const ripple = document.createElement('div'); ripple.className = 'click-ripple'; ripple.style.left = clientX + 'px'; ripple.style.top = clientY + 'px'; document.body.appendChild(ripple); setTimeout(() => ripple.remove(), 400);
  if (audioCtx && audioCtx.state === 'suspended') { audioCtx.resume().then(() => { if (musicPlaying && !musicTimer) playSynthesizer(); }); }
  
  // Eksekusi balok murni instan
  if (active && mover && !isPaused) placeBlock();
}

// Hapus delay bawaan browser pada HP dengan touchstart
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault(); // Blokir fungsi scroll & zoom bawaan agar langsung bereaksi
  handleTap(e);
}, { passive: false });

// Respons klik kiri pada PC langsung dari mousedown (bukan click)
canvas.addEventListener('mousedown', (e) => {
  if(e.button === 0) handleTap(e);
});

document.addEventListener('keydown', (e) => { 
  if (e.code === 'Space' && active && mover && !isPaused) { 
    e.preventDefault(); handleTap(e); 
  } 
});

function clearAllBlocks() {
  if (spawnTimer) clearTimeout(spawnTimer);
  const toRemove = []; scene.traverse(child => { if (child.userData && child.userData.isGameBlock) toRemove.push(child); });
  toRemove.forEach(obj => { scene.remove(obj); if(obj.geometry) obj.geometry.dispose(); if(obj.material) obj.material.dispose(); });
  stack = []; debris = []; mover = null;
}

function initGame(){
  clearAllBlocks(); 
  score=0; combo=0; camY=0; camTargY=0; shakeT=0; active=true; colorIdx=0; isPaused=false;
  scoreEl.textContent='0'; bestEl.textContent= scores[currentDiff][0] || 0;
  comboBadge.classList.add('hidden'); $('speed-badge')?.classList.add('hidden'); pauseBtn.classList.remove('hidden'); $('ui').classList.remove('hidden');

  const gm=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.ShadowMaterial({opacity:.2})); gm.name='gnd'; gm.rotation.x=-Math.PI/2; gm.position.y=-CFG.BLOCK_H/2-.002; gm.receiveShadow=true; gm.userData.isGameBlock = true; scene.add(gm);
  const bm=makeBlock(CFG.INIT_W,CFG.INIT_D,getColor(0)); bm.position.set(0,0,0); scene.add(bm); stack.push({mesh:bm,x:0,z:0,w:CFG.INIT_W,d:CFG.INIT_D});

  if(animId) cancelAnimationFrame(animId);
  let last=performance.now();
  function loop(now){ animId=requestAnimationFrame(loop); let dt = (now-last)/1000; last=now; if(dt>0.1) dt=0.1; if(!isPaused) update(dt); render3D(); }
  loop(performance.now());
  spawnTimer = setTimeout(spawnMover, 400); 
}

function spawnMover(){
  if(!active || isPaused) return; colorIdx++; const t=topBlk(), y=topY()+CFG.BLOCK_H, axis=(stack.length%2===1)?'x':'z';
  const mesh=makeBlock(t.w,t.d,getColor(colorIdx)), sp=randomSpeed();
  mesh.position.set(axis==='x'?t.x+CFG.TRAVEL:t.x, y, axis==='z'?t.z+CFG.TRAVEL:t.z); scene.add(mesh);
  const sb=$('speed-badge'); if(sb){ sb.textContent=SPEED_LABELS[sp.key]; sb.style.background=SPEED_COLORS[sp.key]; sb.classList.remove('hidden'); clearTimeout(sb._timer); sb._timer=setTimeout(()=>sb.classList.add('hidden'),900); }
  mover={mesh,w:t.w,d:t.d,y,axis,dir:-1,speed:sp.val,topX:t.x,topZ:t.z};
}

function placeBlock(){
  if(!active || !mover || isPaused) return; const m=mover; mover=null; const t=topBlk(), ph=m.mesh.position;
  let newX=t.x,newZ=t.z,newW=t.w,newD=t.d, perfect=false, perfTol = getPerfectTolerance();

  if(m.axis==='x'){
    const delta = ph.x - t.x, overlap = t.w - Math.abs(delta);
    if(overlap <= 0){ missBlock(m); return; }
    if(Math.abs(delta) < perfTol){ perfect=true; newX=t.x; newW=t.w; } 
    else { 
      newW = overlap * getCutPenalty(); newX = t.x + delta/2; 
      const cutW = Math.abs(delta);
      const cutX = delta > 0 ? t.x + t.w/2 + cutW/2 : t.x - t.w/2 - cutW/2; 
      spawnDebris(cutW, t.d, cutX, t.z, ph.y, getColor(colorIdx), 'x', delta>0?1:-1); 
    }
    scene.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose();
    const nm=makeBlock(newW,newD,getColor(colorIdx)); nm.position.set(newX,m.y,t.z); scene.add(nm); stack.push({mesh:nm,x:newX,z:t.z,w:newW,d:newD}); onPlaced(nm,perfect);
  } else {
    const delta = ph.z - t.z, overlap = t.d - Math.abs(delta);
    if(overlap <= 0){ missBlock(m); return; }
    if(Math.abs(delta) < perfTol){ perfect=true; newZ=t.z; newD=t.d; } 
    else { 
      newD = overlap * getCutPenalty(); newZ = t.z + delta/2; 
      const cutD = Math.abs(delta);
      const cutZ = delta > 0 ? t.z + t.d/2 + cutD/2 : t.z - t.d/2 - cutD/2; 
      spawnDebris(t.w, cutD, t.x, cutZ, ph.y, getColor(colorIdx), 'z', delta>0?1:-1); 
    }
    scene.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose();
    const nm=makeBlock(newW,newD,getColor(colorIdx)); nm.position.set(t.x,m.y,newZ); scene.add(nm); stack.push({mesh:nm,x:t.x,z:newZ,w:newW,d:newD}); onPlaced(nm,perfect);
  }
}

// LOGIKA FISIKA MURNI BUMI
function spawnDebris(w, d, x, z, y, hex, axis, dir){ 
  // Diberi jarak 0.02 (sangat tipis) agar balok potong tidak bergesekan dengan menara 
  // Jika menara lurus ke bawah, balok ini akan lolos ke jurang sempurna.
  let startX = x + (axis === 'x' ? dir * 0.02 : 0);
  let startZ = z + (axis === 'z' ? dir * 0.02 : 0);
  
  const m = makeBlock(w, d, hex); 
  m.position.set(startX, y, startZ); 
  scene.add(m); 
  
  debris.push({
    mesh: m, w: w, d: d,
    vy: 0, // MURNI GRAVITASI (Tidak melompat sama sekali)
    vx: 0, // Jatuh tegak lurus pada awalnya
    vz: 0, 
    rx: axis === 'z' ? (dir * 1.5) : 0, 
    rz: axis === 'x' ? (-dir * 1.5) : 0,
    bounces: 0 
  }); 
}

function missBlock(m){
  let vx = m.axis === 'x' ? (m.dir * m.speed) : 0;
  let vz = m.axis === 'z' ? (m.dir * m.speed) : 0;

  debris.push({
    mesh: m.mesh, w: m.w, d: m.d,
    vy: 0, // MURNI GRAVITASI
    vx: vx, // Menyimpan momentum arah pergerakannya saat meleset
    vz: vz, 
    rx: m.axis === 'z' ? (m.dir * m.speed * 0.5) : 0, 
    rz: m.axis === 'x' ? (-m.dir * m.speed * 0.5) : 0,
    bounces: 0
  });
  
  shakeT=.45; active=false; sfx('over'); vibrate([100, 50, 100, 50, 200]); comboBadge.classList.add('hidden');
  const prevBest = scores[currentDiff][0] || 0, isNewBest = score > prevBest; saveScore(score);
  $('final-score').textContent = score; $('final-best').textContent = scores[currentDiff][0]; $('new-best-badge').classList.toggle('hidden', !isNewBest);
  pauseBtn.classList.add('hidden'); $('ui').classList.add('hidden');
  setTimeout(()=>goScreen.classList.remove('hidden'), 1000);
}

function onPlaced(mesh,perfect){
  score++; scoreEl.textContent=score; scoreEl.classList.remove('pop'); void scoreEl.offsetWidth; scoreEl.classList.add('pop');
  bestEl.textContent = Math.max(score, scores[currentDiff][0] || 0); camTargY=(stack.length-2)*CFG.BLOCK_H*.90;
  if(perfect){ combo++; sfx('perfect'); vibrate([30, 40, 30]); doFlash(mesh); showCombo(); } 
  else { combo=0; sfx('place'); vibrate([15]); doSquash(mesh); comboBadge.classList.add('hidden'); }
  checkAchievements(); spawnTimer = setTimeout(spawnMover, 80);
}

function doSquash(mesh){ let t=0; const fn=()=>{ t+=.25; mesh.scale.y=1+Math.sin(t*Math.PI)*.08; if(t<1) requestAnimationFrame(fn); else mesh.scale.y=1; }; fn(); }
function doFlash(mesh){ doSquash(mesh); mesh.material.emissive=new THREE.Color(0xffffff); setTimeout(()=>{mesh.material.emissive=new THREE.Color(0x000000);},220); }
function showCombo(){ comboBadge.classList.remove('hidden'); const lbls=['PERFECT!','DOUBLE!','TRIPLE!','AMAZING!','INSANE!','GODLIKE!']; comboText.textContent=lbls[Math.min(combo-1,lbls.length-1)]+' ×'+combo; comboBadge.style.animation='none'; void comboBadge.offsetWidth; comboBadge.style.animation=''; }

function update(dt){
  if(active&&mover){
    const m=mover;
    if(m.axis==='x'){ m.mesh.position.x+=m.dir*m.speed*dt; if(m.mesh.position.x>m.topX+CFG.TRAVEL) m.dir=-1; if(m.mesh.position.x<m.topX-CFG.TRAVEL) m.dir=1; } 
    else { m.mesh.position.z+=m.dir*m.speed*dt; if(m.mesh.position.z>m.topZ+CFG.TRAVEL) m.dir=-1; if(m.mesh.position.z<m.topZ-CFG.TRAVEL) m.dir=1; }
  }
  
  // GRAVITASI SUPER KUAT (Agar terasa padat dan berat)
  const GRAVITY = 35; 

  debris.forEach(d => {
    d.vy -= GRAVITY * dt; 
    let nextY = d.mesh.position.y + d.vy * dt;
    let nextX = d.mesh.position.x + d.vx * dt;
    let nextZ = d.mesh.position.z + d.vz * dt;

    let debBottomY = nextY - CFG.BLOCK_H/2;
    let prevDebBottomY = d.mesh.position.y - CFG.BLOCK_H/2;

    if (d.bounces < 3) {
      for (let i = stack.length - 1; i >= 0; i--) {
        let blk = stack[i];
        let blkTopFace = (i * CFG.BLOCK_H) + CFG.BLOCK_H/2;

        // ANTI-NEMBUS / ANTI-TUNNELING (Memeriksa sepanjang jalur jatuh dalam satu frame)
        if (d.vy < 0 && prevDebBottomY >= blkTopFace - 0.15 && debBottomY <= blkTopFace) {
          let dx = Math.abs(nextX - blk.x);
          let dz = Math.abs(nextZ - blk.z);
          
          if (dx < (d.w/2 + blk.w/2) && dz < (d.d/2 + blk.d/2)) {
            // TABRAKAN VALID (Berhenti menembus, letakkan tepat di atas permukaan)
            nextY = blkTopFace + CFG.BLOCK_H/2; 
            
            // HUKUM PANTULAN FISIKA BENDA PADAT (Bouncing Restitution)
            // Benda kehilangan 70% energinya saat menabrak menara, membuat pantulan redam yang realistis
            d.vy = Math.abs(d.vy) * 0.3; 
            
            // TERGELINCIR NATURAL KELUAR MENARA
            let pushX = nextX - blk.x;
            let pushZ = nextZ - blk.z;
            
            d.vx = d.vx * 0.5 + pushX * 4; // Didorong ke arah luar dari titik tabrakan
            d.vz = d.vz * 0.5 + pushZ * 4;
            
            d.rx += (Math.random() - 0.5) * 5; // Putaran acak setelah menabrak
            d.rz += (Math.random() - 0.5) * 5;
            
            d.bounces++;
            break; // Tabrakan selesai dengan blok tertinggi
          }
        }
      }
    }

    d.mesh.position.y = nextY;
    d.mesh.position.x = nextX;
    d.mesh.position.z = nextZ;
    d.mesh.rotation.x += d.rx * dt * 2;
    d.mesh.rotation.z += d.rz * dt * 2;
  });

  // Pembersihan Lenyap ke Jurang
  debris = debris.filter(d => { 
    if(d.mesh.position.y < -15){ 
      scene.remove(d.mesh); 
      d.mesh.geometry.dispose(); 
      d.mesh.material.dispose(); 
      return false;
    } 
    return true; 
  });

  camY+=(camTargY-camY)*CFG.CAM_EASE; if(shakeT>0) shakeT-=dt;
}

function render3D(){ let sx=0,sy=0; if(shakeT>0){const k=shakeT*.35;sx=(Math.random()-.5)*k;sy=(Math.random()-.5)*k;} camera.position.set(6+sx,8+camY+sy,10+camY*.5); camera.lookAt(0,camY*.6,0); renderer.render(scene,camera); }

// ─── UTILS ───
function openSettings(){ $('main-card').classList.add('hidden'); $('settings-card').classList.remove('hidden'); }
function closeSettings(){ $('settings-card').classList.add('hidden'); $('main-card').classList.remove('hidden'); }
function openAchievements(){ $('main-card').classList.add('hidden'); $('ach-card').classList.remove('hidden'); renderAchievementsUI(); }
function closeAchievements(){ $('ach-card').classList.add('hidden'); $('main-card').classList.remove('hidden'); }
function toggleSetting(k){ const val=!SETTINGS[k]; saveSetting(k,val); const track=$(`${k}-toggle`); track.classList.toggle('on',val); }
function setTheme(t){ saveSetting('theme',t); applyTheme(t); }
function togglePause(e) { if (e) e.stopPropagation(); if (!active || !goScreen.classList.contains('hidden')) return; isPaused = !isPaused; if (isPaused) { $('pause-screen').classList.remove('hidden'); $('pause-diff').textContent = currentDiff.toUpperCase(); $('ui').classList.add('hidden'); } else { $('pause-screen').classList.add('hidden'); $('ui').classList.remove('hidden'); } }
function resumeGame() { togglePause(); }

function startGame(){ 
  const ss=$('start-screen'); ss.style.opacity = '0'; 
  setTimeout(()=>ss.classList.add('hidden'), 200); 
  initGame(); 
}

function restartGame(){ goScreen.classList.add('hidden'); pauseScreen.classList.add('hidden'); initGame(); }

function goMenu(){ 
  goScreen.classList.add('hidden'); pauseScreen.classList.add('hidden'); pauseBtn.classList.add('hidden'); $('ui').classList.add('hidden');
  active=false; isPaused=false; clearAllBlocks(); 
  const ss=$('start-screen'); ss.classList.remove('hidden'); ss.style.opacity = '1';
  $('main-card').classList.remove('hidden'); $('settings-card').classList.add('hidden'); $('ach-card').classList.add('hidden'); 
  updateLeaderboardUI(); 
}

window.initializeGameAudio=initializeGameAudio; window.toggleMusicState=toggleMusicState; window.nextTrack=nextTrack; window.prevTrack=prevTrack; window.startGame=startGame; window.restartGame=restartGame; window.goMenu=goMenu; window.openSettings=openSettings; window.closeSettings=closeSettings; window.openAchievements=openAchievements; window.closeAchievements=closeAchievements; window.toggleSetting=toggleSetting; window.setTheme=setTheme; window.setDifficulty=setDifficulty; window.togglePause=togglePause; window.resumeGame=resumeGame;

window.addEventListener('load',()=>{ 
  loadSettings(); initThree(); renderAchievementsUI(); 
  ['sfx','vib'].forEach(k=>{ const track=$(`${k}-toggle`); if(track) track.classList.toggle('on', SETTINGS[k]); }); 
  applyTheme(SETTINGS.theme); setDifficulty(currentDiff); renderer.render(scene,camera); 
  
  setTimeout(() => {
    $('loading-screen').style.opacity = '0';
    setTimeout(() => {
      $('loading-screen').classList.add('hidden');
      $('init-screen').classList.remove('hidden');
    }, 500);
  }, 1800);
});