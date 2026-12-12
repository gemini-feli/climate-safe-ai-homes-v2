"""Tests do not need Ollama, GPU, live weather, or a ChromaDB database."""
import io
import unittest
from unittest.mock import patch

from PIL import Image
from fastapi.testclient import TestClient
import api
import rag_chatbot as chatbot
from home_safety import household_guidance
from image_safety import assess_image


class NewSafetyTests(unittest.TestCase):
    def test_earthquake_shaking_has_no_flood_content(self):
        result = household_guidance("What to do when there is shaking or vibration during earthquake?")
        self.assertIsNotNone(result)
        self.assertIn("Drop", result[0].replace("DROP", "Drop"))
        self.assertNotIn("flood", result[0].lower())

    def test_damp_walls_actionable(self):
        answer, sources = household_guidance("My walls are damp due to heavy rain. The plaster is peeling.")
        self.assertIn("moisture", answer.lower())
        self.assertIn("dry", answer.lower())
        self.assertTrue(sources)

    def test_rainwater_entered_house(self):
        answer, sources = household_guidance("Rainwater entered my house last night. What should I do?")
        self.assertIn("electrical", answer.lower())
        self.assertIn("cleanup", answer.lower())
        self.assertTrue(sources)

    def test_weather_still_routes_weather(self):
        with patch.object(chatbot, "answer_weather_question", return_value="Weather service response"):
            obj = api.chat(api.ChatRequest(question="What is the weather forecast for Mumbai?"))
        self.assertEqual(obj.mode, "weather")

    def test_water_damaged_sofa(self):
        answer, _ = household_guidance("The floodwater spoiled my sofa and mattress")
        self.assertIn("24–48", answer)
        self.assertIn("mattresses", answer)

    def test_cyclone_rafters_not_diy(self):
        answer, _ = household_guidance("How should I reinforce roof rafters for cyclones?")
        self.assertIn("do not drill", answer.lower())

    def test_collapse_dominates_claim_of_water(self):
        obj = assess_image("The building has collapsed floors, piles of concrete slabs and rubble near a flooded area.")
        self.assertEqual(obj["hazard_type"], "structural")
        self.assertNotIn("Do not walk", obj["answer"])

    def test_flooded_interior_personalized(self):
        obj = assess_image("The living room floor is covered in floodwater next to a sofa.")
        self.assertEqual(obj["hazard_type"], "indoor_flood")
        self.assertIn("furniture", obj["answer"].lower())

    def test_moisture_scene(self):
        obj = assess_image("Visible damp plaster and peeling paint on a wall.")
        self.assertEqual(obj["hazard_type"], "damp_wall")

    def test_api_route_earthquake_not_rag(self):
        chatbot.conversation_history.clear()
        with patch.object(chatbot, "retrieve_context", side_effect=AssertionError("RAG shouldn't run")):
            obj = api.chat(api.ChatRequest(question="What to do when there is shaking during earthquake?"))
        self.assertEqual(obj.mode, "safety")
        self.assertNotIn("flood", obj.answer.lower())

    def test_api_damp_not_weather(self):
        with patch.object(chatbot, "answer_weather_question", side_effect=AssertionError("Weather shouldn't run")):
            obj = api.chat(api.ChatRequest(question="My walls are damp after heavy rain. How to fix them?"))
        self.assertEqual(obj.mode, "safety")

    def test_ambiguous_damage_photo_confirmation(self):
        data = io.BytesIO()
        Image.new("RGB", (64, 64)).save(data, "PNG")
        with patch.object(chatbot, "initialize", return_value=(object(), object())):
            with patch.object(api, "run_vision_model", side_effect=[
                {"message": {"content": "A house damaged by a flood, water pouring around the building."}},
                {"message": {"content": "COLLAPSED_CONCRETE"}},
            ]) as mocked:
                with TestClient(api.app) as client:
                    result = client.post(
                        "/api/analyze-image",
                        files={"image": ("collapse.png", data.getvalue(), "image/png")},
                        data={"question": "Describe visible hazards"},
                    )
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["hazard_type"], "structural")
        self.assertEqual(mocked.call_count, 2)


if __name__ == "__main__":
    unittest.main()
