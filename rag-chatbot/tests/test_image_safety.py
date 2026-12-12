"""Deterministic safety classification tests; no Ollama, API or internet required."""
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from image_safety import assess_image


class ImageSafetyScenarios(unittest.TestCase):
    def test_land_debris_river(self):
        result = assess_image('A flooded area has a yellow excavator and a large pile of timber debris in the water.')
        self.assertEqual(result['hazard_type'], 'landslide_debris')
        self.assertIn('HIGH', result['answer'])
        self.assertIn('riverbanks', result['answer'])

    def test_wildfire_road(self):
        result = assess_image('A road with flames burning among forest trees and smoke.')
        self.assertEqual(result['hazard_type'], 'wildfire')
        self.assertNotIn('elevator', result['answer'].lower())

    def test_drought_vs_heatwave(self):
        result = assess_image('Dry, cracked earth stretches into the distance with no visible hazards.')
        self.assertEqual(result['hazard_type'], 'dry_ground')
        self.assertIn('does not prove', result['answer'])

    def test_flooded_homes(self):
        result = assess_image('An aerial view of flooded homes and buildings in brown water.')
        self.assertEqual(result['hazard_type'], 'flood')
        self.assertIn('Do not walk', result['answer'])

    def test_normal_room(self):
        result = assess_image('A bedroom with a bed, curtains and a teddy bear.')
        self.assertEqual(result['hazard_type'], 'unidentified')
        self.assertIn('NOT DETERMINABLE', result['answer'])

    def test_fire_inside_building(self):
        result = assess_image('Orange flames and smoke in a kitchen near a cupboard.')
        self.assertEqual(result['hazard_type'], 'fire')

    def test_photograph_cannot_prove_earthquake(self):
        result = assess_image('A building with cracked walls and fallen bricks.')
        self.assertEqual(result['hazard_type'], 'structural')
        self.assertNotIn('earthquake caused', result['answer'].lower())

    def test_injury_no_diagnosis(self):
        result = assess_image('An injured person has a visible wound.')
        self.assertEqual(result['hazard_type'], 'injury')
        self.assertIn('cannot assess', result['answer'].lower())

    def test_negated_fire(self):
        result = assess_image('There is no smoke and no flames in the bedroom.')
        self.assertEqual(result['hazard_type'], 'unidentified')

    def test_reported_fire_gets_actions(self):
        result = assess_image('A blurry photo of a wall.', 'My home is on fire')
        self.assertEqual(result['hazard_type'], 'fire')
        self.assertIn('User reported', result['answer'])

    def test_short_observation(self):
        result = assess_image('The image shows a road near a forest that is on fire. ' + 'Fire is spreading. ' * 50)
        self.assertLess(len(result['observations'].split()), 32)


if __name__ == '__main__':
    unittest.main()
