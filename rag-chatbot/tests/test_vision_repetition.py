"""Regression tests for repetitive captions, firefighters and visual uncertainty."""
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
from image_safety import assess_image, is_garbled_observation, is_usable_observation

GARBLE = (
    "urn of water, fire, fireman, fire, fireman's jacket, fireman's pants, "
    "fireman's helmet, fireman's boots, fireman's gloves, "
    "fireman's boots, fireman's boots, fireman's boots, fireman's boots"
)


def upload():
    stream = BytesIO()
    Image.new('RGB', (48, 48), 'white').save(stream, 'PNG')
    return UploadFile(filename='photo.png', file=BytesIO(stream.getvalue()),
                      headers=Headers({'content-type': 'image/png'}))


def mock_reply(caption):
    return {'message': {'content': caption}}


class VisionReliabilityTests(unittest.TestCase):
    def test_garbled_firefighter_caption_is_not_evidence_of_safety(self):
        self.assertTrue(is_garbled_observation(GARBLE))
        self.assertFalse(is_usable_observation(GARBLE))
        self.assertEqual(assess_image(GARBLE)['hazard_type'], 'analysis_unavailable')

    def test_clear_forest_fire_still_routes_wildfire(self):
        self.assertEqual(assess_image('Flames and smoke are engulfing trees beside a forest road.')['hazard_type'], 'wildfire')

    def test_firefighters_without_visible_flames_not_assumed_active_fire(self):
        result = assess_image('Firefighters and a fire engine stand on a street; no visible flames or smoke.')
        self.assertEqual(result['hazard_type'], 'response_scene')
        self.assertIn('CAUTION', result['risk_label'])
        self.assertNotIn('do not use elevators', result['answer'].lower())

    def test_repeated_caption_retry_recovers_visible_fire(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            mock_reply(GARBLE),
            mock_reply('Firefighters are spraying water on burning trees with visible smoke.'),
        ]) as model:
            result = asyncio.run(api.analyze_image(upload(), 'Describe the visible hazards.'))
        self.assertEqual(model.call_count, 2)
        self.assertEqual(result['hazard_type'], 'wildfire')

    def test_repeated_caption_then_normal_room_is_unconfirmed_not_safe(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            mock_reply(GARBLE),
            mock_reply('A normal bedroom with a bed and a green couch.'),
        ]):
            with self.assertRaises(HTTPException) as error:
                asyncio.run(api.analyze_image(upload(), 'Describe the visible hazards.'))
        self.assertEqual(error.exception.status_code, 422)
        self.assertIn('No hazard level was determined', error.exception.detail)

    def test_two_garbled_captions_fail_closed(self):
        with patch.object(api, 'run_vision_model', side_effect=[mock_reply(GARBLE), mock_reply(GARBLE)]):
            with self.assertRaises(HTTPException) as error:
                asyncio.run(api.analyze_image(upload(), 'Describe visible hazards.'))
        self.assertEqual(error.exception.status_code, 503)

    def test_ordinary_room_one_model_call(self):
        with patch.object(api, 'run_vision_model', return_value=mock_reply('A room contains a bed, curtains and a chair.')) as model:
            result = asyncio.run(api.analyze_image(upload(), 'Describe visible hazards.'))
        self.assertEqual(model.call_count, 1)
        self.assertEqual(result['hazard_type'], 'unidentified')


if __name__ == '__main__':
    unittest.main()
