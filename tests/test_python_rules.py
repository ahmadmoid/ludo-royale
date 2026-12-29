import unittest
from app.game.rules import (
    BASE, FINISHED, apply_token_move, create_initial_state,
    get_global_position, get_legal_moves, get_winner, is_safe_square,
)

class LudoRulesTests(unittest.TestCase):
    def test_initial_state_and_six_to_leave(self):
        state = create_initial_state()
        self.assertEqual(get_legal_moves(state['red'], 5), [])
        self.assertEqual(get_legal_moves(state['red'], 6), [0, 1, 2, 3])

    def test_exact_finish(self):
        state = create_initial_state()
        state['red'][0] = 56
        self.assertEqual(get_legal_moves(state['red'], 2), [])
        self.assertEqual(get_legal_moves(state['red'], 1), [0])
        result = apply_token_move(state, 'red', 0, 1)
        self.assertTrue(result.allowed)
        self.assertEqual(result.new_progress, FINISHED)

    def test_capture_on_ordinary_square(self):
        state = create_initial_state()
        state['red'][0] = 1
        state['blue'][0] = 41
        result = apply_token_move(state, 'red', 0, 1)
        self.assertTrue(result.allowed)
        self.assertEqual(result.captured_tokens, (('blue', 0),))
        self.assertEqual(result.new_state['blue'][0], BASE)

    def test_safe_square_prevents_capture(self):
        state = create_initial_state()
        state['red'][0] = 7
        state['blue'][0] = 47
        result = apply_token_move(state, 'red', 0, 1)
        self.assertTrue(is_safe_square(get_global_position('red', 8)))
        self.assertEqual(result.captured_tokens, ())
        self.assertEqual(result.new_state['blue'][0], 47)

    def test_winner_detection(self):
        state = create_initial_state()
        state['red'] = [FINISHED] * 4
        self.assertEqual(get_winner(state), 'red')

if __name__ == '__main__':
    unittest.main()
