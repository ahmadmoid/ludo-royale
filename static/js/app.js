/* LUDO ROYALE — board renderer and local match controller. */
import {
  COLORS, BASE, FINISHED, SAFE_SQUARES, getGlobalPosition,
  createGame, rollDice, moveToken
} from './game-engine.js';
import { TRACK_PATH as track, HOME_LANES as lanes, HOME_BASES as homes, START_CELLS as startCell, STAR_SQUARES } from './board-layout.js';

(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const tg = window.Telegram?.WebApp;
  tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#25104a'); tg?.setBackgroundColor?.('#180b3d');

  const homeScreen = $('#homeScreen');
  const gameScreen = $('#gameScreen');
  const boardHost = $('#board3d');
  const statusEl = $('#status');
  const rollButton = $('#rollButton');
  const turnIndicator = $('#turnIndicator');
  const diceValueEl = $('#diceValue');
  const playersBar = $('.players-bar');
  const playersFooter = $('.game-footer');
  const colorNames = { red: 'قرمز', blue: 'آبی', yellow: 'زرد', green: 'سبز' };
  const palette = {
    red: { main: '#ef334f', dark: '#a80e2e', light: '#ff8192', pale: '#ffe1e5' },
    blue: { main: '#168bff', dark: '#0756ad', light: '#8bcaff', pale: '#dcefff' },
    yellow: { main: '#ffd52e', dark: '#c58c00', light: '#fff09a', pale: '#fff5c8' },
    green: { main: '#00bd88', dark: '#007d60', light: '#7af0c9', pale: '#d9fff1' }
  };
  const safeStars = new Set(STAR_SQUARES);

  let state = null;
  let canvas = null;
  let ctx = null;
  let hitTargets = [];
  let modal = null;
  let botTimer = null;
  let resizeObserver = null;
  let selectedToken = null;
  let animatingMove = false;
  let ringFrame = 0;

  function setStatus(message) { if (statusEl) statusEl.textContent = message; }
  function currentPlayer() { return state?.turn ?? null; }
  function isBotTurn() { return state?.mode === 'bot' && currentPlayer() === 'blue'; }
  function currentLabel() { const color = currentPlayer(); return color ? `نوبت بازیکن ${colorNames[color]}` : 'بازی پایان یافت'; }

  function enterGame(mode) {
    clearTimeout(botTimer);
    state = createGame(mode);
    selectedToken = null;
    homeScreen.hidden = true;
    gameScreen.hidden = false;
    const modeTitle = $('#gameModeTitle');
    if (modeTitle) modeTitle.textContent = mode === 'bot' ? 'بازی با هوش مصنوعی' : 'بازی محلی';
    setStatus('برای بیرون آوردن مهره از خانه، عدد ۶ لازم است.');
    setupCanvas();
    updateInterface();
    drawBoard();
    scheduleBot();
  }

  function backHome() {
    clearTimeout(botTimer);
    closeModal();
    if (gameScreen) gameScreen.hidden = true;
    if (homeScreen) homeScreen.hidden = false;
  }

  function setupCanvas() {
    boardHost.replaceChildren();
    canvas = document.createElement('canvas');
    canvas.className = 'ludo-board-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'تخته تعاملی لودو رویال؛ مهره روشن را برای حرکت انتخاب کنید');
    boardHost.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: false });
    canvas.addEventListener('pointerup', onBoardPointer, { passive: false });
    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(boardHost);
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!canvas || !ctx || !boardHost) return;
    const width = Math.max(1, boardHost.clientWidth);
    const height = Math.max(1, boardHost.clientHeight || width);
    const side = Math.min(width, height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(side * dpr);
    canvas.height = Math.round(side * dpr);
    canvas.style.width = `${side}px`;
    canvas.style.height = `${side}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBoard();
  }

  function roundedRect(x, y, w, h, radius, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function drawCell(row, col, size, fill = '#fffdf7', stroke = '#c9c3b6') {
    const x = col * size, y = row * size;
    ctx.fillStyle = fill;
    ctx.fillRect(x + size * .035, y + size * .035, size * .93, size * .93);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(0.7, size * .025);
    ctx.strokeRect(x + size * .035, y + size * .035, size * .93, size * .93);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(.5, size * .018);
    ctx.beginPath();
    ctx.moveTo(x + size * .08, y + size * .08);
    ctx.lineTo(x + size * .92, y + size * .08);
    ctx.stroke();
  }

  function drawHome(color, size) {
    const { row, col } = homes[color];
    const x = col * size, y = row * size, extent = 6 * size;
    const gradient = ctx.createLinearGradient(x, y, x + extent, y + extent);
    gradient.addColorStop(0, palette[color].light);
    gradient.addColorStop(.48, palette[color].main);
    gradient.addColorStop(1, palette[color].dark);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, extent, extent);
    ctx.save();
    ctx.shadowColor = '#0005'; ctx.shadowBlur = size * .18; ctx.shadowOffsetY = size * .08;
    roundedRect(x + size * .62, y + size * .62, size * 4.76, size * 4.76, size * .48, '#fffdf5', '#ffffff', size * .07);
    ctx.restore();
    const points = [[2,2],[4,2],[2,4],[4,4]];
    points.forEach(([dx, dy], index) => {
      const cx = x + dx * size, cy = y + dy * size;
      ctx.beginPath(); ctx.arc(cx, cy + size * .07, size * .43, 0, Math.PI * 2);
      ctx.fillStyle = '#00000012'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, size * .36, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(cx - size * .12, cy - size * .14, size * .03, cx, cy, size * .4);
      g.addColorStop(0, palette[color].light); g.addColorStop(.55, palette[color].main); g.addColorStop(1, palette[color].dark);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = size * .055; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - size * .1, cy - size * .12, size * .07, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffffb8'; ctx.fill();
    });
  }

  function drawStar(cx, cy, radius) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? radius : radius * .43;
      const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = '#e4b947'; ctx.fill();
    ctx.strokeStyle = '#b78b28'; ctx.lineWidth = radius * .12; ctx.stroke();
  }

  function drawCenter(size) {
    const x = 6 * size, y = 6 * size, side = 3 * size;
    ctx.fillStyle = '#fffdf5'; ctx.fillRect(x, y, side, side);
    const triangles = [
      ['blue', [[x,y],[x+side,y],[x+side/2,y+side/2]]],
      ['red', [[x,y],[x,y+side],[x+side/2,y+side/2]]],
      ['green', [[x,y+side],[x+side,y+side],[x+side/2,y+side/2]]],
      ['yellow', [[x+side,y],[x+side,y+side],[x+side/2,y+side/2]]]
    ];
    triangles.forEach(([color, pts]) => {
      ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath();
      const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
      g.addColorStop(0, palette[color].light); g.addColorStop(1, palette[color].main);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = size * .045; ctx.stroke();
    });
    ctx.strokeStyle = '#b9ad99'; ctx.lineWidth = size * .045; ctx.strokeRect(x, y, side, side);
  }

  function drawBoardBase(size) {
    const total = size * 15;
    ctx.fillStyle = '#f5efe3'; ctx.fillRect(0, 0, total, total);
    // Soft board bevel and inner playing surface.
    ctx.save(); ctx.shadowColor = '#0007'; ctx.shadowBlur = size * .25; ctx.shadowOffsetY = size * .12;
    roundedRect(size * .03, size * .03, total - size * .06, total - size * .06, size * .24, '#f7f2e8', '#ffffff', size * .07);
    ctx.restore();
    Object.keys(homes).forEach(color => drawHome(color, size));

    track.forEach(([row, col], index) => {
      const isStart = COLORS.find(color => startCell[color][0] === row && startCell[color][1] === col);
      const fill = isStart ? palette[isStart].pale : safeStars.has(index) ? '#fff0bd' : '#fffdf7';
      drawCell(row, col, size, fill, '#c7c0b3');
      if (safeStars.has(index)) drawStar((col + .5) * size, (row + .5) * size, size * .25);
      if (isStart) {
        ctx.beginPath(); ctx.arc((col + .5) * size, (row + .5) * size, size * .22, 0, Math.PI * 2);
        ctx.fillStyle = palette[isStart].main; ctx.fill();
      }
    });

    Object.entries(lanes).forEach(([color, cells]) => cells.forEach(([row, col], i) => {
      const g = ctx.createLinearGradient(col * size, row * size, (col + 1) * size, (row + 1) * size);
      g.addColorStop(0, palette[color].light); g.addColorStop(1, palette[color].main);
      drawCell(row, col, size, g, '#ffffff');
      if (i === 5) {
        ctx.beginPath(); ctx.arc((col + .5) * size, (row + .5) * size, size * .13, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffffaa'; ctx.fill();
      }
    }));
    drawCenter(size);
  }

  function tokenBoardPosition(color, progress, index) {
    if (progress === BASE) {
      const home = homes[color];
      const offsets = [[2,2],[4,2],[2,4],[4,4]][index];
      return { row: home.row + offsets[1], col: home.col + offsets[0], zone: 'base' };
    }
    if (progress === FINISHED) {
      const centers = { red: [7.12,7.12], blue: [7.12,7.88], green: [7.88,7.12], yellow: [7.88,7.88] };
      return { row: centers[color][0], col: centers[color][1], zone: 'finished' };
    }
    if (progress >= 52) {
      const [row, col] = lanes[color][progress - 52];
      return { row, col, zone: 'lane' };
    }
    const [row, col] = track[getGlobalPosition(color, progress)];
    return { row, col, zone: 'track' };
  }

  function drawPawn(color, x, y, radius, isLegal, isSelected) {
    const p = palette[color];
    ctx.save();
    if (isLegal || isSelected) { ctx.shadowColor = isSelected ? '#fff4a0' : p.light; ctx.shadowBlur = radius * 1.25; }
    // Ground shadow and circular foot.
    ctx.beginPath(); ctx.ellipse(x, y + radius * .78, radius * .82, radius * .35, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0005'; ctx.fill();
    const base = ctx.createRadialGradient(x - radius * .25, y + radius * .35, radius * .04, x, y + radius * .48, radius * .82);
    base.addColorStop(0, '#ffffff'); base.addColorStop(.35, p.light); base.addColorStop(1, p.dark);
    ctx.beginPath(); ctx.ellipse(x, y + radius * .48, radius * .77, radius * .32, 0, 0, Math.PI * 2);
    ctx.fillStyle = base; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = radius * .12; ctx.stroke();
    // Pawn body: flared lower body, narrow neck and round head.
    ctx.beginPath();
    ctx.moveTo(x - radius * .58, y + radius * .25);
    ctx.quadraticCurveTo(x - radius * .45, y - radius * .2, x - radius * .22, y - radius * .42);
    ctx.lineTo(x - radius * .16, y - radius * .55);
    ctx.lineTo(x + radius * .16, y - radius * .55);
    ctx.lineTo(x + radius * .22, y - radius * .42);
    ctx.quadraticCurveTo(x + radius * .45, y - radius * .2, x + radius * .58, y + radius * .25);
    ctx.quadraticCurveTo(x, y + radius * .52, x - radius * .58, y + radius * .25);
    ctx.closePath();
    const body = ctx.createLinearGradient(x - radius * .5, y, x + radius * .45, y);
    body.addColorStop(0, p.dark); body.addColorStop(.28, p.main); body.addColorStop(.65, p.light); body.addColorStop(1, p.dark);
    ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = radius * .1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - radius * .56, radius * .34, 0, Math.PI * 2);
    const head = ctx.createRadialGradient(x - radius * .13, y - radius * .7, radius * .03, x, y - radius * .56, radius * .4);
    head.addColorStop(0, '#ffffff'); head.addColorStop(.24, p.light); head.addColorStop(1, p.main);
    ctx.fillStyle = head; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = radius * .1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x - radius * .12, y - radius * .68, radius * .075, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffffdd'; ctx.fill();
    if (isLegal) {
      ctx.beginPath(); ctx.arc(x, y - radius * .1, radius * 1.08, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff18a'; ctx.lineWidth = radius * .1; ctx.stroke();
    }
    ctx.restore();
  }

  function drawTokens(size) {
    hitTargets = [];
    const positions = [];
    COLORS.forEach(color => state.tokens[color].forEach((progress, index) => {
      if (!state.players.includes(color) && progress === BASE) return;
      const pos = tokenBoardPosition(color, progress, index);
      positions.push({ color, index, progress, ...pos });
    }));
    const grouped = new Map();
    positions.forEach(token => {
      const key = `${token.row.toFixed(2)}:${token.col.toFixed(2)}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(token);
    });
    for (const group of grouped.values()) group.forEach((token, stackIndex) => {
      const count = group.length;
      const offsets = count === 1 ? [[0,0]] : count === 2 ? [[-.17,-.1],[.17,.1]] : count === 3 ? [[-.18,-.1],[.18,-.1],[0,.2]] : [[-.18,-.16],[.18,-.16],[-.18,.16],[.18,.16]];
      const [ox, oy] = offsets[stackIndex] ?? [0,0];
      const x = (token.col + .5 + ox) * size;
      const y = (token.row + .48 + oy) * size;
      const radius = size * (token.zone === 'base' ? .29 : .28);
      const isLegal = token.color === state.turn && state.legalMoves.includes(token.index);
      const isSelected = selectedToken?.color === token.color && selectedToken?.index === token.index;
      if (isLegal || isSelected) {
        const t = performance.now() / 650;
        ctx.save(); ctx.translate(x, y + radius * .72); ctx.rotate(t * Math.PI * 2);
        ctx.beginPath(); ctx.arc(0, 0, radius * 1.16, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#fff6a2' : palette[token.color].light;
        ctx.lineWidth = Math.max(2, size * .055); ctx.lineCap = 'round'; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = size * .14; ctx.stroke();
        ctx.restore();
      }
      drawPawn(token.color, x, y, radius, isLegal, isSelected);
      hitTargets.push({ x, y: y - radius * .12, radius: radius * 1.2, color: token.color, index: token.index });
    });
  }

  function drawBoard() {
    if (!ctx || !canvas || !state) return;
    const size = canvas.clientWidth / 15;
    const side = size * 15;
    ctx.clearRect(0, 0, side, side);
    drawBoardBase(size);
    drawTokens(size);
    // Thin outer royal rim.
    ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, size * .09);
    ctx.strokeRect(size * .035, size * .035, side - size * .07, side - size * .07);
    ctx.restore();
    if (state.phase === 'move' && !animatingMove && !isBotTurn() && !ringFrame) {
      const tick = () => { if (state?.phase === 'move' && !animatingMove && !isBotTurn()) { drawBoard(); ringFrame = requestAnimationFrame(tick); } else { ringFrame = 0; } };
      ringFrame = requestAnimationFrame(tick);
    } else if (state.phase !== 'move' && ringFrame) { cancelAnimationFrame(ringFrame); ringFrame = 0; }
  }

  function onBoardPointer(event) {
    if (!state || state.phase !== 'move' || isBotTurn()) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.clientWidth / rect.width;
    const x = (event.clientX - rect.left) * scale;
    const y = (event.clientY - rect.top) * scale;
    const hit = hitTargets.slice().reverse().find(target => Math.hypot(target.x - x, target.y - y) <= target.radius * 1.25);
    if (hit) tryMove(hit.color, hit.index);
  }

  async function tryMove(color, index) {
    if (animatingMove) return;
    const before = state;
    const result = moveToken(before, color, index);
    if (!result.ok) return;
    animatingMove = true;
    if (ringFrame) { cancelAnimationFrame(ringFrame); ringFrame = 0; }
    const from = before.tokens[color][index];
    const to = result.state.tokens[color][index];
    const steps = from === BASE ? 1 : Math.max(1, to - from);
    const startAt = from === BASE ? 0 : from;
    const duration = 112;
    for (let step = 1; step <= steps; step++) {
      const progress = from === BASE ? 0 : startAt + step;
      state = { ...before, tokens: Object.fromEntries(COLORS.map(c => [c, before.tokens[c].slice()])) };
      state.tokens[color][index] = progress;
      state.legalMoves = before.legalMoves;
      state.phase = 'move';
      drawBoard();
      await new Promise(resolve => setTimeout(resolve, duration));
    }
    state = result.state;
    animatingMove = false;
    selectedToken = null;
    const event = state.lastEvent;
    if (state.phase === 'finished') {
      updateInterface(); drawBoard(); showGameResult(); return;
    }
    if (event.captured?.length) setStatus(`آفرین! ${event.captured.length} مهره حریف را زدی؛ نوبت اضافه داری.`);
    else if (event.reachedFinish) setStatus('یک مهره را به مقصد رساندی!');
    else setStatus('');
    updateInterface(); drawBoard(); scheduleBot();
  }

  function roll(fromBot = false) {
    if (!state || state.phase !== 'roll' || state.winner || (isBotTurn() && !fromBot)) return;
    rollButton.classList.remove('rolling'); void rollButton.offsetWidth; rollButton.classList.add('rolling');
    const value = 1 + Math.floor(Math.random() * 6);
    const result = rollDice(state, value);
    if (!result.ok) return;
    state = result.state;
    selectedToken = null;
    if (diceValueEl) diceValueEl.textContent = String(value);\n    rollButton.textContent = ['⚀','⚁','⚂','⚃','⚄','⚅'][value - 1];
    if (result.event === 'three-sixes-penalty') setStatus('سه بار پشت سر هم ۶ آمد؛ نوبت این بازیکن از دست رفت.');
    else if (result.event === 'no-legal-move') setStatus(value === 6 ? '۶ آمد، اما مهره قابل حرکت نداری؛ دوباره تاس بینداز.' : `عدد ${value} آمد؛ حرکت قانونی نداری.`);
    else setStatus(`عدد تاس ${value} است؛ یکی از مهره‌های روشن را انتخاب کن.`);
    updateInterface(); drawBoard(); scheduleBot();
  }

  function chooseBotMove() {
    const options = state.legalMoves.slice();
    const color = state.turn;
    const opponentColors = state.players.filter(c => c !== color);
    const score = index => {
      const progress = state.tokens[color][index];
      const destinationProgress = progress === BASE ? 0 : progress + state.dice;
      const global = getGlobalPosition(color, destinationProgress);
      let value = destinationProgress * 2;
      if (progress === BASE) value += 35;
      if (destinationProgress === FINISHED) value += 500;
      if (global !== null && !SAFE_SQUARES.includes(global)) {
        for (const opponent of opponentColors) {
          state.tokens[opponent].forEach(p => {
            if (getGlobalPosition(opponent, p) === global) value += 180;
          });
        }
      }
      if (destinationProgress >= 52) value += 25;
      return value;
    };
    return options.sort((a, b) => score(b) - score(a))[0];
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    if (!isBotTurn() || state.phase === 'finished') return;
    botTimer = setTimeout(() => {
      if (!isBotTurn() || !state) return;
      if (state.phase === 'roll') roll(true);
      else if (state.phase === 'move') {
        const index = chooseBotMove();
        if (Number.isInteger(index)) tryMove('blue', index);
      }
    }, state.phase === 'roll' ? 650 : 720);
  }

  function updateInterface() {
    if (!state) return;
    const isHuman = !isBotTurn();
    turnIndicator.textContent = currentLabel();
    turnIndicator.dataset.player = currentPlayer() || '';
    rollButton.disabled = state.phase !== 'roll' || !isHuman || state.phase === 'finished' || animatingMove;
    if (diceValueEl && state.phase === 'roll' && !state.dice) diceValueEl.textContent = '—';\n    if (state.phase === 'roll' && !state.dice) rollButton.textContent = '🎲';
    renderPlayerCards();
  }

  function renderPlayerCards() {
    const icons = { red: '🔴', blue: '🔵', yellow: '🟡', green: '🟢' };
    if (!playersBar || !playersFooter) return;
    playersBar.replaceChildren(); playersFooter.replaceChildren();
    state.players.forEach((color, index) => {
      const card = document.createElement('div');
      card.className = `player-card ${color}-player${color === state.turn ? ' active' : ''}${state.finishedOrder.includes(color) ? ' completed' : ''}`;
      const avatar = document.createElement('div'); avatar.className = 'player-avatar'; avatar.textContent = icons[color];
      const name = document.createElement('strong'); name.textContent = `بازیکن ${colorNames[color]}`;
      const detail = document.createElement('small'); detail.textContent = state.mode === 'bot' && color === 'blue' ? 'هوش مصنوعی' : `بازیکن ${index + 1}`;
      card.append(avatar, name, detail); playersBar.appendChild(card);
      const footerItem = document.createElement('div'); footerItem.textContent = `${icons[color]} بازیکن ${colorNames[color]}`;
      footerItem.classList.toggle('active', color === state.turn);
      footerItem.classList.toggle('completed', state.finishedOrder.includes(color));
      playersFooter.appendChild(footerItem);
    });
  }

  function showGameResult() {
    const rankingText = state.rankings.map((color, index) => `${index + 1}. ${colorNames[color]}`).join('\n');
    showModal('🏆 بازی به پایان رسید', `برنده: بازیکن ${colorNames[state.winner]}\n\nترتیب نهایی:\n${rankingText}`, [
      { text: 'بازی دوباره', action: () => enterGame(state.mode) },
      { text: 'بازگشت به خانه', action: backHome }
    ]);
  }

  function showModal(title, message, actions = []) {
    closeModal();
    modal = document.createElement('div'); modal.className = 'lr-modal-backdrop';
    const panel = document.createElement('section'); panel.className = 'lr-modal'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    const close = document.createElement('button'); close.className = 'lr-close'; close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'بستن'); close.addEventListener('click', closeModal);
    const heading = document.createElement('h3'); heading.textContent = title;
    const body = document.createElement('p'); body.textContent = message;
    const actionBox = document.createElement('div'); actionBox.className = 'lr-modal-actions';
    actions.forEach(item => { const button = document.createElement('button'); button.className = 'lr-action'; button.type = 'button'; button.textContent = item.text; button.addEventListener('click', () => { closeModal(); item.action?.(); }); actionBox.appendChild(button); });
    panel.append(close, heading, body, actionBox); modal.appendChild(panel); document.body.appendChild(modal);
  }

  function closeModal() { modal?.remove(); modal = null; }
  function openSettings() {
    showModal('راهنمای قوانین لودو', 'برای خارج‌کردن مهره عدد ۶ لازم است. با عدد تاس حرکت کن و برای ورود به خانه پایانی عدد دقیق بیاور. خانه‌های ستاره‌دار امن‌اند. زدن مهره حریف و رساندن مهره به مقصد نوبت اضافه می‌دهد. سه بار ۶ پشت سر هم باعث از دست رفتن نوبت می‌شود.', [{ text: 'متوجه شدم' }]);
  }
  function chooseMode(mode) {
    if (mode === 'private' || mode === 'friends') {
      showModal('بازی آنلاین', 'حالت آنلاین و اتاق خصوصی هنوز در مرحله توسعه است. فعلاً می‌توانی با هوش مصنوعی یا به‌صورت محلی بازی کنی.', [
        { text: 'بازی با هوش مصنوعی', action: () => enterGame('bot') },
        { text: 'بازی محلی', action: () => enterGame('local') },
        { text: 'فعلاً نه' }
      ]);
      return;
    }
    enterGame(mode);
  }

  $$('.mode-card').forEach(button => button.addEventListener('click', () => chooseMode(button.dataset.mode)));
  $('.ludo-launch-button')?.addEventListener('click', () => enterGame('local'));
  $$('.icon-button').forEach(button => {
    if (button.getAttribute('aria-label') === 'تنظیمات' || button.querySelector('img[src*="settings"]')) button.addEventListener('click', openSettings);
  });
  $('#backButton')?.addEventListener('click', backHome);
  rollButton?.addEventListener('click', () => roll(false));
  const nav = $$('.bottom-nav button');
  nav.forEach((button, index) => button.addEventListener('click', () => {
    nav.forEach(item => item.classList.remove('active')); button.classList.add('active');
    if (index === 2) { backHome(); return; }
    showModal(index === 0 ? 'اجتماعی' : 'رویدادها', 'این بخش پس از تکمیل امکانات آنلاین فعال می‌شود.', [{ text: 'باشه' }]);
  }));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 200));
})();
