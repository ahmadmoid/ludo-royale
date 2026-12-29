from dataclasses import dataclass

PLAYERS = ("red", "blue", "yellow", "green")
TOKENS_PER_PLAYER = 4
TRACK_LENGTH = 52


@dataclass(frozen=True)
class MoveResult:
    allowed: bool
    reason: str


def validate_dice_value(value: int) -> bool:
    return 1 <= value <= 6


def validate_token_move(current_progress: int, dice_value: int) -> MoveResult:
    """Basic helper: -1 base, 0..51 track, 52..57 home lane, 58 finished."""
    if not validate_dice_value(dice_value):
        return MoveResult(False, "Dice value must be between 1 and 6.")
    if current_progress == 58:
        return MoveResult(False, "Token has already finished.")
    if current_progress == -1:
        return MoveResult(dice_value == 6, "A six is required to leave base." if dice_value != 6 else "Token may leave base.")
    if current_progress + dice_value > 58:
        return MoveResult(False, "Exact count is required to finish.")
    return MoveResult(True, "Move is valid.")
