"""Safe CPU-only mocked tests for the vision model upgrade."""
import asyncio
import io
import unittest
from unittest.mock import patch
from fastapi import UploadFile, HTTPException
from starlette.datastructures import Headers
from PIL import Image
import api


def image(width=1200, height=700):
    buf = io.BytesIO()
    Image.new('RGB', (width, height), (175, 175, 175)).save(buf, format='JPEG')
    return UploadFile(filename='image.jpg', file=io.BytesIO(buf.getvalue()),
                      headers=Headers({'content-type': 'image/jpeg'}))


class VisionUpgradeBehavior(unittest.TestCase):
    def test_default_recommends_more_capable_vision_model(self):
        self.assertTrue(api.VISION_MODEL)
        self.assertEqual(api.VISION_IMAGE_SIDE, 896)

    def test_single_model_call_for_clear_structural_damage(self):
        with patch.object(api, 'run_vision_model', return_value={
            'message': {'content': 'A large concrete apartment building has collapsed with piles of broken floors and rubble.'}
        }) as mock_model:
            result = asyncio.run(api.analyze_image(image(), 'Describe the visible hazards.'))
            self.assertEqual(result['hazard_type'], 'structural')
            self.assertEqual(mock_model.call_count, 1)
            img_bytes = mock_model.call_args[0][1]
            with Image.open(io.BytesIO(img_bytes)) as img:
                self.assertLessEqual(max(img.size), 896)
                self.assertEqual(img.mode, 'RGB')

    def test_repetitive_caption_is_not_mislabeled_safe(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            {'message': {'content':'Buildings'}},
            {'message': {'content':'rubble rubble rubble rubble rubble rubble rubble rubble rubble rubble'}}
        ]):
            with self.assertRaises(HTTPException) as ctx:
                asyncio.run(api.analyze_image(image(), 'Describe visible hazards.'))
            self.assertEqual(ctx.exception.status_code, 503)
            self.assertIn('no usable image description', ctx.exception.detail)

    def test_user_reported_fire_works_without_visual_caption(self):
        with patch.object(api, 'run_vision_model', side_effect=[
            {'message': {'content':'No.'}}, {'message': {'content':'No.'}}
        ]):
            result = asyncio.run(api.analyze_image(image(), 'My house is on fire'))
            self.assertEqual(result['hazard_type'], 'fire')
            self.assertIn('USER-REPORTED', result['answer'])

if __name__ == '__main__':
    unittest.main()
