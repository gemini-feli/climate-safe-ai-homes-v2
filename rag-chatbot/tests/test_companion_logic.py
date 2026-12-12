"""Run: python -m unittest discover -s tests -v

Tests use fake Ollama/embedding modules and fake OpenWeather responses; no model,
network connection, GPU or ChromaDB files are needed for these unit tests.
"""
import io
from datetime import datetime, timedelta, timezone
import pathlib
import sys
import types
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# Lightweight dependency shims for the unit test environment. No local model
# files or API credentials are loaded. Only import interfaces are required.
for name in ("ollama", "chromadb"):
    if name not in sys.modules:
        sys.modules[name] = types.ModuleType(name)
if "sentence_transformers" not in sys.modules:
    mod = types.ModuleType("sentence_transformers")
    mod.SentenceTransformer = lambda *args, **kwargs: None
    sys.modules["sentence_transformers"] = mod

from PIL import Image
from fastapi.testclient import TestClient
import api
import rag_chatbot as bot
from image_safety import assess_image


def fake_weather(endpoint, params):
    location = params["q"]
    if "forecast" in endpoint:
        tomorrow = datetime.now(timezone.utc).date() + timedelta(days=1)
        midday = datetime(tomorrow.year, tomorrow.month, tomorrow.day, 12, tzinfo=timezone.utc)
        return {
            "city": {"name": location, "country": "IN", "timezone": 0},
            "list": [{"dt": int(midday.timestamp()), "main": {"temp": 29.0},
                      "weather": [{"description": "clear sky"}], "pop": 0.15}],
        }, None
    return {
        "name": location, "sys": {"country": "IN"},
        "main": {"temp": 30}, "wind": {},
        "weather": [{"description": "clear sky"}],
    }, None


class WeatherTests(unittest.TestCase):
    def setUp(self):
        bot.last_weather_city = None
        bot.pending_weather_question = None
        bot.conversation_history.clear()

    def test_forecast_then_bare_city(self):
        with patch.object(bot, "_get_weather_data", side_effect=fake_weather) as request:
            first = api.chat(api.ChatRequest(question="How can I check the weather forecast for my city?"))
            self.assertEqual(first.mode, "weather")
            self.assertIn("Which city", first.answer)
            self.assertEqual(request.call_count, 0)
            second = api.chat(api.ChatRequest(question="Pune"))
            self.assertEqual(second.mode, "weather")
            self.assertIn("Weather forecast for Pune", second.answer)
            self.assertEqual(request.call_count, 1)
            self.assertIsNone(bot.pending_weather_question)

    def test_current_weather_city_reply(self):
        with patch.object(bot, "_get_weather_data", side_effect=fake_weather):
            api.chat(api.ChatRequest(question="What's the current weather in my city?"))
            self.assertIn("Current weather for Mumbai", api.chat(api.ChatRequest(question="Mumbai")).answer)

    def test_weather_followups(self):
        with patch.object(bot, "_get_weather_data", side_effect=fake_weather):
            api.chat(api.ChatRequest(question="What's the weather in Pune?"))
            mumbai = api.chat(api.ChatRequest(question="What about Mumbai?"))
            self.assertEqual(mumbai.mode, "weather")
            self.assertIn("Mumbai", mumbai.answer)
            tomorrow = api.chat(api.ChatRequest(question="And tomorrow?"))
            self.assertEqual(tomorrow.mode, "weather")
            self.assertIn("forecast for Mumbai", tomorrow.answer)

    def test_clear_clears_pending(self):
        with patch.object(bot, "_get_weather_data", side_effect=fake_weather):
            api.chat(api.ChatRequest(question="Weather forecast for my city"))
            api.clear_conversation()
            self.assertFalse(bot.should_route_weather("Pune"))

    def test_safety_question_not_misrouted_to_weather(self):
        self.assertFalse(bot.is_weather_question("How do I prepare my house for heavy rainfall?"))
        self.assertTrue(bot.is_weather_question("What is the current temperature in Pune?"))

    def test_weather_does_not_swallow_emergency(self):
        bot.pending_weather_question = "Weather forecast for which city?"
        result = api.chat(api.ChatRequest(question="My house is on fire"))
        self.assertEqual(result.mode, "emergency")
        self.assertIn("FIRE", result.answer)

    def test_emergency_not_blocked_by_busy_vision(self):
        # Simulate an ongoing vision / RAG inference in a second worker.
        with api.model_lock:
            result = api.chat(api.ChatRequest(question="My house is on fire"))
        self.assertEqual(result.mode, "emergency")


class ImageSafetyTests(unittest.TestCase):
    def test_flames_give_actions(self):
        data = assess_image("Flames and smoke are visible by furniture.")
        self.assertEqual(data["hazard_type"], "fire")
        self.assertEqual(data["risk_level"], "urgent_precautions")
        self.assertIn("Do not", data["answer"])

    def test_flooded_road_not_declared_safe(self):
        data = assess_image("A flooded road with water covering the street.")
        self.assertEqual(data["hazard_type"], "flood")
        self.assertIn("Do not walk", data["answer"])
        self.assertIn("cannot establish", data["warning"])

    def test_cracked_wall_not_earthquake_diagnosis(self):
        data = assess_image("A wall with large cracks and fallen bricks.")
        self.assertEqual(data["hazard_type"], "structural")
        self.assertNotIn("earthquake caused", data["answer"].lower())

    def test_normal_room_without_hazard(self):
        data = assess_image("A bedroom has a bed, windows and a wooden cupboard.")
        self.assertEqual(data["hazard_type"], "unidentified")
        self.assertIn("does not mean the place is safe", data["answer"])

    def test_no_smoke_is_not_fire(self):
        data = assess_image("No flames, smoke or fire are visible in the room.")
        self.assertEqual(data["hazard_type"], "unidentified")

    def test_injury_not_diagnosed(self):
        data = assess_image("A person appears injured with a visible wound.")
        self.assertEqual(data["hazard_type"], "injury")
        self.assertIn("cannot assess severity", data["answer"].lower())

    def test_user_active_fire_report_not_ignored(self):
        data = assess_image("A dark blurry room.", "My house is on fire right now")
        self.assertEqual(data["hazard_type"], "fire")
        self.assertIn("User reported", data["answer"])

    def test_image_api_backward_compatible(self):
        buffer = io.BytesIO()
        Image.new("RGB", (48, 48)).save(buffer, format="PNG")
        with patch.object(bot, "initialize", return_value=(object(), object())):
            with patch.object(api, "run_vision_model", return_value={
                "message": {"content": "Smoke and flames appear near a wall."}
            }):
                with TestClient(api.app) as client:
                    result = client.post(
                        "/api/analyze-image",
                        files={"image": ("example.png", buffer.getvalue(), "image/png")},
                        data={"question": "What should I do?"},
                    )
        self.assertEqual(result.status_code, 200, result.text)
        obj = result.json()
        self.assertEqual(obj["mode"], "image")
        self.assertEqual(obj["hazard_type"], "fire")
        self.assertTrue(obj["answer"])
        self.assertTrue(obj["actions"])


if __name__ == "__main__":
    unittest.main()
