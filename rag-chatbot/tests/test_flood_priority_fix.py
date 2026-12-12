"""Deterministic classification regression tests; no Ollama/GPU/network required."""
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from image_safety import assess_image


class FloodPriorityTests(unittest.TestCase):
    def test_fast_floodwater_around_house(self):
        result = assess_image('A white two-storey house is surrounded by fast moving floodwater.')
        self.assertEqual(result['hazard_type'], 'flood')
        self.assertIn('HIGH', result['answer'])

    def test_flooded_homes(self):
        result = assess_image('Several flooded houses stand near a river with fast-moving water.')
        self.assertEqual(result['hazard_type'], 'flood')

    def test_fast_water_inside_living_room(self):
        result = assess_image('Water is flooding a living room, rushing over the floor near a couch.')
        self.assertEqual(result['hazard_type'], 'indoor_flood')

    def test_fast_river_bridge_still_river_surge(self):
        result = assess_image('Pedestrians stand on a bridge over a raging river with turbulent, fast-moving muddy water.')
        self.assertEqual(result['hazard_type'], 'river_surge')

    def test_river_near_houses_not_automatically_flooding_them(self):
        result = assess_image('A raging muddy river has a rapid current; houses are visible farther away on dry ground.')
        self.assertEqual(result['hazard_type'], 'river_surge')


if __name__ == '__main__':
    unittest.main()
