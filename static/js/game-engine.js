/* LUDO ROYALE — deterministic classic Ludo rules engine. */
export const COLORS = Object.freeze(['red', 'blue', 'yellow', 'green']);
export const TOKENS_PER_PLAYER = 4;
export const TRACK_LENGTH = 52;
export const BASE = -1;
export const FINISHED = 57;
export const SAFE_SQUARES = Object.freeze([0, 8, 13, 21, 26, 34, 39, 47]);
export const START_POSITIONS = Object.freeze({ red: 0, blue: 13, yellow: 26, green: 39 });

const safeSet = new Set(SAFE_SQUARES);

export function createGame(mode = 'local') {
  const players = mode === 'bot' ? ['red', 'blue'] : COLORS.slice();
  return {
    mode,
    players,
    turn: players[0],
    tokens: Object.fromEntries(COLORS.map(color => [color, Array(TOKENS_PER_PLAYER).fill(BASE)])),
    dice: null,
    legalMoves: [],
    consecutiveSixes: 0,
    finishedOrder: [],
    winner: null,
    rankings: [],
    lastEvent: { type: 'start' },
    phase: 'roll'
  };
}

export function getCurrentPlayer(state) { return state?.turn ?? null; }
export function isSafeSquare(position) { return Number.isInteger(position) && safeSet.has(position); }

export function getGlobalPosition(color, progress) {
  if (!COLORS.includes(color) || !Number.isInteger(progress) || progress < 0 || progress > 51) return null;
  return (START_POSITIONS[color] + progress) % TRACK_LENGTH;
}

export function getLegalMoves(state, color = state.turn, dice = state.dice) {
  if (!state || !COLORS.includes(color) || !Number.isInteger(dice) || dice < 1 || dice > 6) return [];
  return state.tokens[color].flatMap((progress, index) => {
    if (progress === FINISHED) return [];
    if (progress === BASE) return dice === 6 ? [index] : [];
    return progress + dice <= FINISHED ? [index] : [];
  });
}

function cloneState(state) {
  return {
    ...state,
    players: state.players.slice(),
    tokens: Object.fromEntries(COLORS.map(c => [c, state.tokens[c].slice()])),
    legalMoves: state.legalMoves.slice(),
    finishedOrder: state.finishedOrder.slice(),
    rankings: state.rankings.slice(),
    lastEvent: { ...state.lastEvent }
  };
}

function nextActivePlayer(state, afterColor) {
  const active = state.players.filter(c => !state.finishedOrder.includes(c));
  if (active.length <= 1) return active[0] ?? null;
  const start = state.players.indexOf(afterColor);
  for (let step = 1; step <= state.players.length; step++) {
    const candidate = state.players[(start + step) % state.players.length];
    if (active.includes(candidate)) return candidate;
  }
  return active[0];
}

function endTurn(state, reason = 'turn-ended') {
  state.turn = nextActivePlayer(state, state.turn);
  state.dice = null;
  state.legalMoves = [];
  state.consecutiveSixes = 0;
  state.phase = 'roll';
  state.lastEvent = { type: reason };
  return state;
}

function settleGame(state) {
  const active = state.players.filter(c => !state.finishedOrder.includes(c));
  if (active.length <= 1 && state.finishedOrder.length >= state.players.length - 1) {
    if (active.length === 1) state.rankings = [...state.finishedOrder, active[0]];
    else state.rankings = state.finishedOrder.slice();
    state.winner = state.rankings[0] ?? null;
    state.turn = null;
    state.dice = null;
    state.legalMoves = [];
    state.phase = 'finished';
    state.lastEvent = { type: 'game-finished', winner: state.winner, rankings: state.rankings.slice() };
    return true;
  }
  return false;
}

export function rollDice(previous, value) {
  if (!previous || previous.phase !== 'roll' || previous.winner || !Number.isInteger(value) || value < 1 || value > 6) {
    return { ok: false, state: previous, reason: 'roll-not-allowed' };
  }
  const state = cloneState(previous);
  if (value === 6) state.consecutiveSixes += 1;
  else state.consecutiveSixes = 0;

  if (state.consecutiveSixes >= 3) {
    endTurn(state, 'three-sixes-penalty');
    return { ok: true, state, event: 'three-sixes-penalty' };
  }

  state.dice = value;
  state.legalMoves = getLegalMoves(state);
  state.phase = state.legalMoves.length ? 'move' : 'roll';

  if (!state.legalMoves.length) {
    const event = { type: 'no-legal-move', value };
    if (value === 6) {
      state.dice = null;
      state.phase = 'roll';
      state.lastEvent = event;
    } else {
      endTurn(state, 'no-legal-move');
      state.lastEvent = event;
    }
    return { ok: true, state, event: event.type };
  }

  state.lastEvent = { type: 'rolled', value, legalMoves: state.legalMoves.slice() };
  return { ok: true, state, event: 'rolled' };
}

export function moveToken(previous, color, tokenIndex) {
  if (!previous || previous.phase !== 'move' || previous.winner || color !== previous.turn || !previous.legalMoves.includes(tokenIndex)) {
    return { ok: false, state: previous, reason: 'move-not-allowed' };
  }
  const state = cloneState(previous);
  const dice = state.dice;
  const oldProgress = state.tokens[color][tokenIndex];
  const newProgress = oldProgress === BASE ? 0 : oldProgress + dice;
  state.tokens[color][tokenIndex] = newProgress;

  const destination = getGlobalPosition(color, newProgress);
  const captured = [];
  if (destination !== null && !isSafeSquare(destination)) {
    for (const opponent of state.players) {
      if (opponent === color) continue;
      state.tokens[opponent].forEach((progress, index) => {
        if (getGlobalPosition(opponent, progress) === destination) {
          state.tokens[opponent][index] = BASE;
          captured.push({ color: opponent, tokenIndex: index });
        }
      });
    }
  }

  const reachedFinish = newProgress === FINISHED;
  const allFinished = state.tokens[color].every(progress => progress === FINISHED);
  if (allFinished && !state.finishedOrder.includes(color)) state.finishedOrder.push(color);

  state.dice = null;
  state.legalMoves = [];
  state.phase = 'roll';
  state.lastEvent = { type: 'moved', color, tokenIndex, from: oldProgress, to: newProgress, captured, reachedFinish };

  if (settleGame(state)) return { ok: true, state, event: 'game-finished' };

  const extraTurn = dice === 6 || captured.length > 0 || reachedFinish;
  if (dice !== 6) state.consecutiveSixes = 0;
  if (!extraTurn || state.finishedOrder.includes(color)) {
    state.turn = nextActivePlayer(state, color);
    state.consecutiveSixes = 0;
  }
  return { ok: true, state, event: 'moved' };
}

export function getTokenBoardPosition(color, progress, track, lanes, homes) {
  if (progress === BASE) {
    const home = homes[color];
    const offsets = [[2, 2], [4, 2], [2, 4], [4, 4]];
    const [dx, dy] = offsets[0];
    return { row: home.row + dy, col: home.col + dx, zone: 'base' };
  }
  if (progress === FINISHED) return { row: 7, col: 7, zone: 'finished' };
  if (progress >= 52) {
    const [row, col] = lanes[color][progress - 52];
    return { row, col, zone: 'lane' };
  }
  const [row, col] = track[getGlobalPosition(color, progress)];
  return { row, col, zone: 'track' };
}
