
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

# -----------------------------
# Game constants
# -----------------------------

PLAYERS = ("red", "blue", "yellow", "green")

TOKENS_PER_PLAYER = 4
TRACK_LENGTH = 52

BASE = -1
HOME_LANE_START = 52
FINISHED = 57

SAFE_SQUARES = frozenset({
    0, 8, 13, 21, 26, 34, 39, 47
})

START_POSITIONS = {
    "red": 0,
    "blue": 13,
    "yellow": 26,
    "green": 39,
}


# -----------------------------
# Data classes
# -----------------------------

@dataclass(frozen=True)
class MoveResult:
    allowed: bool
    reason: str


@dataclass(frozen=True)
class MoveApplication:
    allowed: bool
    reason: str
    new_progress: int
    captured_tokens: Tuple[Tuple[str, int], ...] = ()
    new_state: Optional[Dict[str, List[int]]] = None


# -----------------------------
# Basic validation
# -----------------------------

def validate_dice_value(value: int) -> bool:
    return (
        isinstance(value, int)
        and not isinstance(value, bool)
        and 1 <= value <= 6
    )


def validate_player(player: str) -> bool:
    return isinstance(player, str) and player in PLAYERS


def validate_progress(progress: int) -> bool:
    return (
        isinstance(progress, int)
        and not isinstance(progress, bool)
        and BASE <= progress <= FINISHED
    )


# -----------------------------
# Move validation
# -----------------------------

def validate_token_move(
    current_progress: int,
    dice_value: int
) -> MoveResult:

    if not validate_dice_value(dice_value):
        return MoveResult(
            False,
            "Dice value must be between 1 and 6."
        )

    if not validate_progress(current_progress):
        return MoveResult(
            False,
            "Invalid token position."
        )

    if current_progress == FINISHED:
        return MoveResult(
            False,
            "Token has already finished."
        )

    if current_progress == BASE:
        if dice_value == 6:
            return MoveResult(
                True,
                "Token may leave base."
            )

        return MoveResult(
            False,
            "A six is required to leave base."
        )

    if current_progress + dice_value > FINISHED:
        return MoveResult(
            False,
            "Exact count is required to finish."
        )

    return MoveResult(
        True,
        "Move is valid."
    )


# -----------------------------
# Legal moves
# -----------------------------

def get_legal_moves(
    token_progresses: List[int],
    dice_value: int
) -> List[int]:

    if not validate_dice_value(dice_value):
        return []

    if not isinstance(token_progresses, list):
        return []

    if len(token_progresses) != TOKENS_PER_PLAYER:
        return []

    legal_moves = []

    for index, progress in enumerate(token_progresses):
        result = validate_token_move(progress, dice_value)

        if result.allowed:
            legal_moves.append(index)

    return legal_moves


# -----------------------------
# Board position helpers
# -----------------------------

def get_global_position(
    player: str,
    progress: int
) -> Optional[int]:

    if not validate_player(player):
        raise ValueError("Unknown player.")

    if not validate_progress(progress):
        raise ValueError("Invalid token position.")

    # Base, home lane and finished tokens
    # do not occupy the shared main track.
    if progress < 0 or progress > 51:
        return None

    return (
        START_POSITIONS[player] + progress
    ) % TRACK_LENGTH


def is_safe_square(global_position: int) -> bool:
    if (
        not isinstance(global_position, int)
        or isinstance(global_position, bool)
    ):
        return False

    return global_position in SAFE_SQUARES


# -----------------------------
# Initial game state
# -----------------------------

def create_initial_state() -> Dict[str, List[int]]:
    return {
        player: [BASE] * TOKENS_PER_PLAYER
        for player in PLAYERS
    }


# -----------------------------
# Game state validation
# -----------------------------

def validate_game_state(state: dict) -> bool:

    if not isinstance(state, dict):
        return False

    if set(state.keys()) != set(PLAYERS):
        return False

    for player in PLAYERS:
        tokens = state[player]

        if not isinstance(tokens, list):
            return False

        if len(tokens) != TOKENS_PER_PLAYER:
            return False

        for progress in tokens:
            if not validate_progress(progress):
                return False

    return True


# -----------------------------
# Apply token movement
# -----------------------------

def apply_token_move(
    state: dict,
    player: str,
    token_index: int,
    dice_value: int
) -> MoveApplication:

    if not validate_game_state(state):
        return MoveApplication(
            False,
            "Invalid game state.",
            BASE
        )

    if not validate_player(player):
        return MoveApplication(
            False,
            "Unknown player.",
            BASE
        )

    if (
        not isinstance(token_index, int)
        or isinstance(token_index, bool)
        or not 0 <= token_index < TOKENS_PER_PLAYER
    ):
        return MoveApplication(
            False,
            "Invalid token index.",
            BASE
        )

    current_progress = state[player][token_index]

    validation = validate_token_move(
        current_progress,
        dice_value
    )

    if not validation.allowed:
        return MoveApplication(
            False,
            validation.reason,
            current_progress
        )

    # Create a separate copy so the original state
    # is not changed unexpectedly.
    new_state = {
        name: tokens.copy()
        for name, tokens in state.items()
    }

    # Move out of base or advance on the board.
    if current_progress == BASE:
        new_progress = 0
    else:
        new_progress = current_progress + dice_value

    new_state[player][token_index] = new_progress

    captured = []

    destination = get_global_position(
        player,
        new_progress
    )

    # Capture opponent tokens on non-safe squares.
    if (
        destination is not None
        and not is_safe_square(destination)
    ):

        for opponent in PLAYERS:

            if opponent == player:
                continue

            for opponent_index, opponent_progress in enumerate(
                new_state[opponent]
            ):

                opponent_position = get_global_position(
                    opponent,
                    opponent_progress
                )

                if opponent_position == destination:

                    new_state[opponent][opponent_index] = BASE

                    captured.append(
                        (opponent, opponent_index)
                    )

    # IMPORTANT:
    # Return the updated state so the game engine
    # can use the new positions and captured tokens.
    return MoveApplication(
        allowed=True,
        reason="Move completed.",
        new_progress=new_progress,
        captured_tokens=tuple(captured),
        new_state=new_state
    )


# -----------------------------
# Winning conditions
# -----------------------------

def has_won(token_progresses: List[int]) -> bool:

    if not isinstance(token_progresses, list):
        return False

    if len(token_progresses) != TOKENS_PER_PLAYER:
        return False

    return all(
        progress == FINISHED
        for progress in token_progresses
    )


def get_winner(state: dict) -> Optional[str]:

    if not validate_game_state(state):
        return None

    for player in PLAYERS:

        if has_won(state[player]):
            return player

    return None
