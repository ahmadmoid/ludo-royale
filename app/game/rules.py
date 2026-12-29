
from dataclasses import dataclass
from typing import Dict, List, Tuple

PLAYERS = ("red", "blue", "yellow", "green")
TOKENS_PER_PLAYER = 4
TRACK_LENGTH = 52

BASE = -1
FINISHED = 58
HOME_LANE_START = 52

# نقاط امن: خانه‌های شروع و خانه‌های ستاره‌ای
SAFE_SQUARES = frozenset({
    0, 8, 13, 21, 26, 34, 39, 47
})

# خانه شروع هر بازیکن روی مسیر 52 خانه‌ای
START_POSITIONS = {
    "red": 0,
    "blue": 13,
    "yellow": 26,
    "green": 39,
}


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


def validate_dice_value(value: int) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 6


def validate_player(player: str) -> bool:
    return player in PLAYERS


def validate_token_move(
    current_progress: int,
    dice_value: int
) -> MoveResult:
    """Validate one token move.

    Progress:
    -1 = base
    0..51 = shared main track
    52..57 = player's home lane
    58 = finished
    """

    if not validate_dice_value(dice_value):
        return MoveResult(False, "Dice value must be between 1 and 6.")

    if not isinstance(current_progress, int):
        return MoveResult(False, "Invalid token position.")

    if current_progress < BASE or current_progress > FINISHED:
        return MoveResult(False, "Invalid token position.")

    if current_progress == FINISHED:
        return MoveResult(False, "Token has already finished.")

    if current_progress == BASE:
        if dice_value == 6:
            return MoveResult(True, "Token may leave base.")
        return MoveResult(False, "A six is required to leave base.")

    if current_progress + dice_value > FINISHED:
        return MoveResult(False, "Exact count is required to finish.")

    return MoveResult(True, "Move is valid.")


def get_legal_moves(
    token_progresses: List[int],
    dice_value: int
) -> List[int]:
    """Return indexes of tokens that can legally move."""

    if not validate_dice_value(dice_value):
        return []

    if len(token_progresses) != TOKENS_PER_PLAYER:
        return []

    return [
        index
        for index, progress in enumerate(token_progresses)
        if validate_token_move(progress, dice_value).allowed
    ]


def get_global_position(player: str, progress: int):
    """Convert a token's relative progress to a shared track position."""

    if not validate_player(player):
        raise ValueError("Unknown player.")

    if not isinstance(progress, int) or progress < BASE or progress > FINISHED:
        raise ValueError("Invalid token position.")

    if progress < 0 or progress > 51:
        return None

    return (START_POSITIONS[player] + progress) % TRACK_LENGTH


def is_safe_square(global_position: int) -> bool:
    return global_position in SAFE_SQUARES


def create_initial_state() -> Dict[str, List[int]]:
    """Create a fresh game with four tokens in each player's base."""

    return {
        player: [BASE] * TOKENS_PER_PLAYER
        for player in PLAYERS
    }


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
            if (
                not isinstance(progress, int)
                or isinstance(progress, bool)
                or progress < BASE
                or progress > FINISHED
            ):
                return False

    return True


def apply_token_move(
    state: dict,
    player: str,
    token_index: int,
    dice_value: int
) -> MoveApplication:
    """Apply a legal move and capture vulnerable opponent tokens.

    The input state is never modified.
    """

    if not validate_game_state(state):
        return MoveApplication(
            False, "Invalid game state.", BASE
        )

    if not validate_player(player):
        return MoveApplication(
            False, "Unknown player.", BASE
        )

    if not isinstance(token_index, int) or isinstance(token_index, bool):
        return MoveApplication(
            False, "Invalid token index.", BASE
        )

    if not 0 <= token_index < TOKENS_PER_PLAYER:
        return MoveApplication(
            False, "Invalid token index.", BASE
        )

    current = state[player][token_index]
    validation = validate_token_move(current, dice_value)

    if not validation.allowed:
        return MoveApplication(
            False, validation.reason, current
        )

    new_progress = (
        0 if current == BASE else current + dice_value
    )

    new_state = {
        name: tokens.copy()
        for name, tokens in state.items()
    }

    new_state[player][token_index] = new_progress

    captured = []

    destination = get_global_position(player, new_progress)

    # Only tokens on the shared track can capture.
    # Safe squares cannot be captured.
    if destination is not None and not is_safe_square(destination):
        for opponent in PLAYERS:
            if opponent == player:
                continue

            for opponent_index, opponent_progress in enumerate(
                new_state[opponent]
            ):
                opponent_position = get_global_position(
                    opponent, opponent_progress
                )

                if opponent_position == destination:
                    new_state[opponent][opponent_index] = BASE
                    captured.append((opponent, opponent_index))

    return MoveApplication(
        True,
        "Move completed.",
        new_progress,
        tuple(captured)
    )


def has_won(token_progresses: List[int]) -> bool:
    """A player wins when all four tokens have finished."""

    return (
        len(token_progresses) == TOKENS_PER_PLAYER
        and all(progress == FINISHED for progress in token_progresses)
    )


def get_winner(state: dict):
    """Return the winning player's color, or None."""

    if not validate_game_state(state):
        return None

    for player in PLAYERS:
        if has_won(state[player]):
            return player

    return None
