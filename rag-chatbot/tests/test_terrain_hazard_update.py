"""CPU-friendly terrain and regression tests (no live Ollama calls)."""
import asyncio
from io import BytesIO
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from PIL import Image
from fastapi import HTTPException, UploadFile
from starlette.datastructures import Headers

import api
from image_safety import assess_image, needs_surface_check


def fake_upload():
    image_bytes = BytesIO()
    Image.new('RGB', (48, 48), 'white').save(image_bytes, 'PNG')
    return UploadFile(filename='sample.png', file=BytesIO(image_bytes.getvalue()),
                      headers=Headers({'content-type': 'image/png'}))


def model_reply(s):
    return {'message': {'content': s}}


class TerrainHazardTests(unittest.TestCase):
    def test_crumbling_cliff_by_water_not_a_flood(self):
        observation = ('A large hillside with a steep, crumbling cliff face, '
                       'and a large body of water on the right side.')
        result = assess_image(observation)
        self.assertEqual(result['hazard_type'], 'slope_instability')
        self.assertIn('CAUTION', result['risk_label'])
        self.assertIn('cliff', result['answer'].lower())
        self.assertNotIn('swim through floodwater', result['answer'].lower())

    def test_eroding_riverbank(self):
        result = assess_image('An eroding riverbank has a steep slope and loose stones.')
        self.assertEqual(result['hazard_type'], 'slope_instability')

    def test_stable_scenic_cliff_not_declared_landslide(self):
        result = assess_image('A green hillside and a rocky cliff beside a quiet lake.')
        self.assertEqual(result['hazard_type'], 'unidentified')

    def test_cracked_ground_watch_not_confirmed_drought(self):
        result = assess_image('Dry cracked earth extends across a flat empty plain.')
        self.assertEqual(result['hazard_type'], 'dry_ground')
        self.assertIn('WATCH', result['risk_label'])
        self.assertIn('does not prove', result['answer'])

    def test_urns_caption_triggers_one_terrain_check(self):
        self.assertTrue(needs_surface_check('Several urns are visible, and they are cracked and broken.'))
        with patch.object(api, 'run_vision_model', side_effect=[
            model_reply('Several urns are visible, and they are cracked and broken.'),
            model_reply('A wide stretch of exposed dry cracked soil and bare earth.'),
        ]) as patched:
            result = asyncio.run(api.analyze_image(fake_upload(),
                'Describe the visible hazards and suggest immediate safety steps.'))
            self.assertEqual(result['hazard_type'], 'dry_ground')
            self.assertEqual(patched.call_count, 2)

    def test_conflicting_probe_not_accepted_as_new_hazard(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            model_reply('Several urns are visible, and they are cracked and broken.'),
            model_reply('There are flames inside an apartment bedroom.'),
        ]):
            with self.assertRaises(HTTPException) as err:
                asyncio.run(api.analyze_image(fake_upload(), 'Describe visible hazards.'))
        self.assertEqual(err.exception.status_code, 422)

    def test_slope_visual_inference_once(self):
        with patch.object(api, 'run_vision_model', return_value=model_reply(
            'A steep crumbling cliff face is visible on a hillside next to a lake.'
        )) as patched:
            result = asyncio.run(api.analyze_image(fake_upload(),
                'Describe visible hazards.'))
            self.assertEqual(result['hazard_type'], 'slope_instability')
            self.assertEqual(patched.call_count, 1)

    def test_existing_hazards_preserved(self):
        items = {
            'indoor_flood': 'A sofa and coffee table stand in murky floodwater inside the living room.',
            'structural': 'A concrete apartment building has collapsed into rubble and twisted reinforcement.',
            'flood': 'Several houses and buildings are surrounded by floodwater.',
            'wildfire': 'Flames and thick smoke cover trees near a forest road.',
            'unidentified': 'A tidy bedroom contains a bed, a curtain and a cupboard.',
        }
        for category, scene in items.items():
            with self.subTest(category=category):
                self.assertEqual(assess_image(scene)['hazard_type'], category)


if __name__ == '__main__':
    unittest.main()
