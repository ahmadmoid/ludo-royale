import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, rollDice, moveToken, getLegalMoves, getGlobalPosition, isSafeSquare } from '../static/js/game-engine.js';

function preparedState(mode = 'bot') {
  const state = createGame(mode);
  return state;
}

test('a six is required to leave base and the player keeps the turn', () => {
  let state = preparedState();
  let result = rollDice(state, 5);
  assert.equal(result.state.legalMoves.length, 0);
  assert.equal(result.state.turn, 'blue');
  state = preparedState();
  result = rollDice(state, 6);
  assert.deepEqual(result.state.legalMoves, [0, 1, 2, 3]);
  const moved = moveToken(result.state, 'red', 0);
  assert.equal(moved.state.tokens.red[0], 0);
  assert.equal(moved.state.turn, 'red');
});

test('exact finish is required; overshooting is not legal', () => {
  const state = preparedState();
  state.tokens.red[0] = 56;
  assert.deepEqual(getLegalMoves(state, 'red', 2), []);
  assert.deepEqual(getLegalMoves(state, 'red', 1), [0]);
  state.phase = 'move'; state.dice = 1; state.legalMoves = [0];
  const result = moveToken(state, 'red', 0);
  assert.equal(result.state.tokens.red[0], 57);
  assert.equal(result.state.lastEvent.reachedFinish, true);
});

test('a token captures an opponent on an ordinary square', () => {
  const state = preparedState();
  state.tokens.red[0] = 1;
  state.tokens.blue[0] = 41;
  const rolled = rollDice(state, 1).state;
  const moved = moveToken(rolled, 'red', 0);
  assert.deepEqual(moved.state.lastEvent.captured, [{ color: 'blue', tokenIndex: 0 }]);
  assert.equal(moved.state.tokens.blue[0], -1);
  assert.equal(moved.state.turn, 'red');
});

test('safe squares protect opponent tokens', () => {
  const state = preparedState();
  state.tokens.red[0] = 7;
  state.tokens.blue[0] = 47;
  const rolled = rollDice(state, 1).state;
  const moved = moveToken(rolled, 'red', 0);
  assert.equal(isSafeSquare(getGlobalPosition('red', 8)), true);
  assert.equal(moved.state.tokens.blue[0], 47);
  assert.equal(moved.state.lastEvent.captured.length, 0);
});

test('three consecutive sixes forfeit the turn', () => {
  let state = preparedState();
  state = moveToken(rollDice(state, 6).state, 'red', 0).state;
  state = moveToken(rollDice(state, 6).state, 'red', 0).state;
  const third = rollDice(state, 6);
  assert.equal(third.event, 'three-sixes-penalty');
  assert.equal(third.state.turn, 'blue');
  assert.equal(third.state.consecutiveSixes, 0);
});

test('the first player to finish wins a two-player match', () => {
  const state = preparedState('bot');
  state.tokens.red = [56, 57, 57, 57];
  state.phase = 'move'; state.dice = 1; state.legalMoves = [0];
  const result = moveToken(state, 'red', 0);
  assert.equal(result.state.phase, 'finished');
  assert.equal(result.state.winner, 'red');
  assert.deepEqual(result.state.rankings, ['red', 'blue']);
});

test('board geometry contains 52 unique track squares and six home-lane squares per colour', async () => {
  const { TRACK_PATH, HOME_LANES, START_CELLS } = await import('../static/js/board-layout.js');
  assert.equal(TRACK_PATH.length, 52);
  assert.equal(new Set(TRACK_PATH.map(([r, c]) => `${r},${c}`)).size, 52);
  for (const color of ['red', 'blue', 'yellow', 'green']) {
    assert.equal(HOME_LANES[color].length, 6);
    assert.deepEqual(TRACK_PATH[[0,13,26,39][['red','blue','yellow','green'].indexOf(color)]], START_CELLS[color]);
  }
});

test('illegal token selection cannot mutate the game', () => {
  const state = preparedState();
  const rolled = rollDice(state, 6).state;
  const before = JSON.stringify(rolled);
  const result = moveToken(rolled, 'blue', 0);
  assert.equal(result.ok, false);
  assert.equal(JSON.stringify(rolled), before);
});

test('local four-player match records finish order and last place', () => {
  const state = preparedState('local');
  state.tokens.red = [56, 57, 57, 57];
  state.phase = 'move'; state.dice = 1; state.legalMoves = [0];
  const first = moveToken(state, 'red', 0).state;
  assert.deepEqual(first.finishedOrder, ['red']);
  assert.equal(first.turn, 'blue');
  first.tokens.blue = [56, 57, 57, 57]; first.phase = 'move'; first.dice = 1; first.legalMoves = [0];
  const second = moveToken(first, 'blue', 0).state;
  assert.deepEqual(second.finishedOrder, ['red', 'blue']);
  second.tokens.yellow = [56, 57, 57, 57]; second.phase = 'move'; second.dice = 1; second.legalMoves = [0];
  const final = moveToken(second, 'yellow', 0).state;
  assert.equal(final.phase, 'finished');
  assert.deepEqual(final.rankings, ['red', 'blue', 'yellow', 'green']);
});
