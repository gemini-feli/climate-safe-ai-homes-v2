"""Mocked smoke tests: verifies routing, NOT Moondream's accuracy on real photos."""
import asyncio
from io import BytesIO
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from PIL import Image
from fastapi import UploadFile
from starlette.datastructures import Headers

import api
from image_safety import assess_image, needs_scene_check


def image_upload():
    b = BytesIO()
    Image.new('RGB', (48, 48), 'white').save(b, 'PNG')
    return UploadFile(filename='image.png', file=BytesIO(b.getvalue()),
                      headers=Headers({'content-type': 'image/png'}))


def reply(s):
    return {'message': {'content': s}}


class PresentationPhotoTests(unittest.TestCase):
    def test_collapsed_building_not_flood_or_landslide(self):
        r = assess_image('A city scene with a large pile of rubble and debris, a crane and a building in ruins.')
        self.assertEqual(r['hazard_type'], 'structural')
        self.assertIn('HIGH', r['answer'])
        self.assertIn('cannot establish', r['answer'])

    def test_earthquake_is_possible_not_photo_proven(self):
        r = assess_image('A concrete apartment building has collapsed into rubble.',
                         'This was after an earthquake. What should I do?')
        self.assertEqual(r['hazard_type'], 'structural')
        self.assertIn('aftershocks', r['answer'])
        self.assertIn('cannot establish the cause', r['answer'])

    def test_exposed_hillside_and_soil_rubble(self):
        r = assess_image('A large hillside with a steep slope, a large sinkhole and a pile of rubble.')
        self.assertEqual(r['hazard_type'], 'landslide_debris')
        self.assertIn('HIGH', r['risk_label'])
        self.assertIn('slope', r['answer'].lower())

    def test_bridge_over_raging_river(self):
        r = assess_image('Pedestrians on a bridge over a raging turbulent river with fast-moving muddy water.')
        self.assertEqual(r['hazard_type'], 'river_surge')
        self.assertIn('HIGH', r['answer'])
        self.assertIn('bridge', r['answer'].lower())

    def test_ordinary_calm_river_not_flash_flood(self):
        r = assess_image('A calm blue river runs beside green grass.')
        self.assertEqual(r['hazard_type'], 'unidentified')

    def test_normal_trees_do_not_trigger_disaster(self):
        r = assess_image('A small green grove of palm trees and grass.')
        self.assertEqual(r['hazard_type'], 'unidentified')
        self.assertIn('does not mean the place is safe', r['answer'])

    def test_debris_needs_second_scene_check(self):
        self.assertTrue(needs_scene_check('People beside a pile of trees and debris with a yellow excavator.'))

    def test_debris_without_vision_evidence_cautious(self):
        r = assess_image('People beside a pile of trees and debris with a yellow excavator.')
        self.assertEqual(r['hazard_type'], 'debris')
        self.assertNotIn('NO OBVIOUS HAZARD', r['answer'])

    def test_clear_flood_fast_path(self):
        with patch.object(api, 'run_vision_model', return_value=reply(
            'Many homes surrounded by muddy floodwater.')) as model:
            r = asyncio.run(api.analyze_image(image_upload(), 'What should I do?'))
        self.assertEqual(r['hazard_type'], 'flood')
        self.assertEqual(model.call_count, 1)

    def test_ambiguous_debris_probe_detects_water(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            reply('People standing around a pile of trees and debris with a yellow tractor.'),
            reply('A muddy river is visible behind the debris piles and logs.'),
        ]) as model:
            r = asyncio.run(api.analyze_image(image_upload(), 'Describe visible hazards.'))
        self.assertEqual(r['hazard_type'], 'landslide_debris')
        self.assertEqual(model.call_count, 2)

    def test_inconclusive_probe_never_claims_no_hazard(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            reply('People standing around a pile of trees and debris with a yellow tractor.'),
            reply('No.'),
        ]) as model:
            r = asyncio.run(api.analyze_image(image_upload(), 'Describe visible hazards.'))
        self.assertEqual(r['hazard_type'], 'debris')
        self.assertEqual(model.call_count, 2)

    def test_structural_fast_path(self):
        with patch.object(api, 'run_vision_model', return_value=reply(
            'Several floors of a concrete building collapsed with rubble and twisted steel.')) as model:
            r = asyncio.run(api.analyze_image(image_upload(), 'Describe hazards.'))
        self.assertEqual(r['hazard_type'], 'structural')
        self.assertEqual(model.call_count, 1)


if __name__ == '__main__':
    unittest.main()
