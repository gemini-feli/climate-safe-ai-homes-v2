"""No Ollama inference required: tests use mocked Moondream responses."""
import asyncio
from io import BytesIO
import unittest
from unittest.mock import patch

from fastapi import HTTPException, UploadFile
from PIL import Image
from starlette.datastructures import Headers

import api
from image_safety import assess_image, is_usable_observation


def picture():
    stream = BytesIO()
    Image.new('RGB', (80, 60), 'white').save(stream, 'PNG')
    return UploadFile(
        filename='sample.png', file=BytesIO(stream.getvalue()),
        headers=Headers({'content-type': 'image/png'}),
    )


async def call_with_responses(*responses, question='Describe the visible hazards and suggest immediate safety steps.'):
    with patch.object(api, 'run_vision_model', side_effect=[{'message': {'content': x}} for x in responses]) as mock_model:
        output = await api.analyze_image(picture(), question)
        return output, mock_model.call_count


class VisionNonAnswerTests(unittest.TestCase):
    def test_no_is_not_valid_observation(self):
        for item in ['No.', 'Yes.', '', 'No visible hazards.', 'I cannot determine.', 'Unknown']:
            with self.subTest(item=item):
                self.assertFalse(is_usable_observation(item))

    def test_room_is_valid_observation(self):
        self.assertTrue(is_usable_observation('A bedroom contains a bed with a blanket and curtains.'))

    def test_invalid_nonanswer_never_says_no_obvious_hazard(self):
        result = assess_image('No.')
        self.assertEqual(result['hazard_type'], 'analysis_unavailable')
        self.assertNotIn('NO OBVIOUS HAZARD', result['answer'])

    def test_retry_collapsed_building(self):
        result, count = asyncio.run(call_with_responses(
            'No.', 'Several concrete building floors have collapsed into rubble with exposed steel.'
        ))
        self.assertEqual(result['hazard_type'], 'structural')
        self.assertIn('HIGH', result['answer'])
        self.assertEqual(count, 2)

    def test_retry_flooded_house(self):
        result, count = asyncio.run(call_with_responses(
            'No.', 'A white two-storey house is surrounded by fast moving floodwater.'
        ))
        self.assertEqual(result['hazard_type'], 'flood')
        self.assertEqual(count, 2)

    def test_normal_room_does_not_retry(self):
        result, count = asyncio.run(call_with_responses(
            'A bedroom contains a bed, curtains and a teddy bear.'
        ))
        self.assertEqual(result['hazard_type'], 'unidentified')
        self.assertEqual(count, 1)

    def test_both_nonanswers_are_api_error(self):
        with self.assertRaises(HTTPException) as caught:
            asyncio.run(call_with_responses('No.', 'Yes.'))
        self.assertEqual(caught.exception.status_code, 503)
        self.assertIn('no usable image description', caught.exception.detail)

    def test_active_user_report_can_get_nonvisual_fallback(self):
        result, count = asyncio.run(call_with_responses('No.', 'No.', question='My home is on fire'))
        self.assertEqual(result['hazard_type'], 'fire')
        self.assertIn('USER-REPORTED', result['answer'])
        self.assertNotIn('Visible: No.', result['answer'])
        self.assertEqual(count, 2)


if __name__ == '__main__':
    unittest.main()
