"""Focused Moondream drought-scene regressions (mocked; no Ollama calls)."""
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


def picture():
    buf = BytesIO()
    Image.new('RGB', (64, 48), 'white').save(buf, 'PNG')
    return UploadFile(
        filename='scene.png', file=BytesIO(buf.getvalue()),
        headers=Headers({'content-type': 'image/png'}),
    )


def model_answer(message):
    return {'message': {'content': message}}


async def analyze_with_model(*observations):
    with patch.object(api, 'run_vision_model', side_effect=[model_answer(x) for x in observations]) as mock:
        result = await api.analyze_image(picture(), 'Describe the visible hazards and suggest immediate safety steps.')
        return result, mock.call_count


class DryGroundVisionTests(unittest.TestCase):
    def test_bare_soil_identified(self):
        for observation in [
            'A broad plain of dry cracked soil under a clear sky.',
            'Bare ground has many large cracks across the earth.',
            'The mud is deeply cracked in the exposed riverbed.',
        ]:
            with self.subTest(observation=observation):
                result = assess_image(observation)
                self.assertEqual(result['hazard_type'], 'dry_ground')
                self.assertIn('does not prove', result['answer'])

    def test_urns_caption_requests_ground_check(self):
        obs = 'Several urns are visible in the image, and they are cracked and broken.'
        self.assertTrue(needs_surface_check(obs))
        self.assertEqual(assess_image(obs)['hazard_type'], 'unidentified')

    def test_three_correct_hazards_keep_fast_path(self):
        samples = {
            'indoor_flood': 'A living room has a sofa and table standing in floodwater.',
            'structural': 'Several floors of a concrete apartment building collapsed into rubble.',
            'flood': 'Many houses are surrounded by floodwater.',
        }
        for expected, observation in samples.items():
            with self.subTest(expected=expected):
                self.assertEqual(assess_image(observation)['hazard_type'], expected)
                self.assertFalse(needs_surface_check(observation))

    def test_normal_room_does_not_need_ground_check(self):
        self.assertFalse(needs_surface_check('A bedroom with a bed, curtains and a teddy bear.'))

    def test_urns_error_recovered_by_terrain_probe(self):
        result, calls = asyncio.run(analyze_with_model(
            'Several urns are visible, and they are cracked and broken.',
            'Bare soil on a plain is dry and cracked in large polygons.',
        ))
        self.assertEqual(result['hazard_type'], 'dry_ground')
        self.assertEqual(calls, 2)
        self.assertIn('not prove', result['answer'])

    def test_inconclusive_probe_is_not_reassuring(self):
        with self.assertRaises(HTTPException) as caught:
            asyncio.run(analyze_with_model(
                'Several urns are visible, and they are cracked and broken.',
                'I cannot determine what is on the ground.',
            ))
        self.assertEqual(caught.exception.status_code, 422)
        self.assertIn('No hazard rating was made', caught.exception.detail)

    def test_normal_room_only_one_model_call(self):
        result, calls = asyncio.run(analyze_with_model(
            'A bedroom with a bed, curtains, and a teddy bear.',
        ))
        self.assertEqual(result['hazard_type'], 'unidentified')
        self.assertEqual(calls, 1)

    def test_flood_only_one_model_call(self):
        result, calls = asyncio.run(analyze_with_model(
            'A group of houses are surrounded by floodwater.',
        ))
        self.assertEqual(result['hazard_type'], 'flood')
        self.assertEqual(calls, 1)


if __name__ == '__main__':
    unittest.main()
