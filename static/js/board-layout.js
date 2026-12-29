/* Standard 15x15 Ludo board geometry. Coordinates are [row, column]. */
export const BOARD_SIZE = 15;
export const TRACK_PATH = Object.freeze([
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],
  [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
  [7,0],[6,0]
].map(point => Object.freeze(point)));

export const HOME_LANES = Object.freeze({
  red: Object.freeze([[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]].map(Object.freeze)),
  blue: Object.freeze([[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]].map(Object.freeze)),
  yellow: Object.freeze([[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]].map(Object.freeze)),
  green: Object.freeze([[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]].map(Object.freeze))
});

export const HOME_BASES = Object.freeze({
  red: Object.freeze({ row: 0, col: 0 }),
  blue: Object.freeze({ row: 0, col: 9 }),
  yellow: Object.freeze({ row: 9, col: 9 }),
  green: Object.freeze({ row: 9, col: 0 })
});

export const START_CELLS = Object.freeze({
  red: Object.freeze([6,1]),
  blue: Object.freeze([1,8]),
  yellow: Object.freeze([8,13]),
  green: Object.freeze([13,6])
});

export const STAR_SQUARES = Object.freeze([8, 21, 34, 47]);
