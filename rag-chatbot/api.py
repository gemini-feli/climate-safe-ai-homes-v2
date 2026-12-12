from contextlib import asynccontextmanager
from io import BytesIO
from threading import Lock
from pathlib import Path
import os
import re
import traceback

from image_safety import (assess_image, is_usable_observation, needs_surface_check,
                          needs_scene_check, needs_fire_flood_check, needs_wall_check,
                          is_garbled_observation)
from home_safety import household_guidance

import ollama
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool
from dotenv import load_dotenv

import rag_chatbot as chatbot


# Protect shared conversation state briefly; serialize CPU-intensive LLM work separately.
chat_lock = Lock()
model_lock = Lock()
HISTORY_LIMIT = 12
MAX_IMAGE_BYTES = 5 * 1024 * 1024

# Qwen2.5-VL 3B is a more capable image interpreter than the small Moondream
# model used previously. It runs locally through Ollama without a paid API.
# Install explicitly: ollama pull qwen2.5vl:3b
# To use your previous model: set CLIMANEST_VISION_MODEL=moondream in .env.
load_dotenv(Path(__file__).resolve().parent / ".env")
VISION_MODEL = os.getenv("CLIMANEST_VISION_MODEL", "qwen2.5vl:3b").strip() or "qwen2.5vl:3b"
# 896px preserves more detail in disaster photographs; aspect ratio remains
# unchanged. A larger image can increase CPU inference time and memory.
VISION_IMAGE_SIDE = 896


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Initializing ClimaNest chatbot...")
    try:
        embedding_model, collection = chatbot.initialize()
        app.state.chatbot_ready = (
            embedding_model is not None and collection is not None
        )
        if app.state.chatbot_ready:
            print("ClimaNest chatbot initialized successfully.")
        else:
            print("WARNING: ClimaNest chatbot initialization is incomplete.")
    except Exception:
        app.state.chatbot_ready = False
        print("ERROR: ClimaNest chatbot initialization failed.")
        traceback.print_exc()

    print(f"Vision model selected: {VISION_MODEL}. Check: ollama list")
    print("ClimaNest API startup complete.")
    yield


app = FastAPI(
    title="ClimaNest Chatbot API",
    description="Standalone local RAG chatbot API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:5501",
        "http://127.0.0.1:5501",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(default="", max_length=5000)
    question: str = Field(default="", max_length=5000)


class ChatResponse(BaseModel):
    answer: str
    sources: list[str] = Field(default_factory=list)
    mode: str = "rag"


@app.get("/")
def root():
    return {
        "status": "ok",
        "service": "ClimaNest Chatbot API",
    }


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "ClimaNest Chatbot API",
        "chatbot_ready": getattr(app.state, "chatbot_ready", False),
        "vision_model_configured": VISION_MODEL,
    }


@app.post("/api/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    message = (request.message or request.question).strip()

    if not message:
        return ChatResponse(
            answer="Please enter a question.",
            sources=[],
            mode="error",
        )

    try:
        # Emergency answers must never wait for Moondream or Llama inference.
        intent = chatbot.detect_emergency_intent(message)
        # Do not misroute "my walls are damp after rain" to the live
        # weather service just because the word "rain" appears in it.
        explicit_weather = bool(re.search(
            r"\b(?:current weather|weather in|weather for|forecast|current temperature|temperature in|will it rain)\b",
            message, re.I,
        ))
        home_result = household_guidance(message) if not intent and not explicit_weather else None
        if intent:
            answer = chatbot.get_emergency_response(intent)
            sources, mode = [], "emergency"
        elif home_result is not None:
            with chat_lock:
                chatbot.pending_weather_question = None
            answer, sources = home_result
            mode = "safety"
        elif chatbot.should_route_weather(message):
            # Weather state is still shared in this local single-user prototype.
            # Do not hold the memory lock across network requests.
            answer = chatbot.answer_weather_question(message)
            sources, mode = [], "weather"
        else:
            # Fast, source-referenced advice for earthquake shaking, wall
            # moisture, damaged furniture and home construction concerns.
            # Unlike RAG this does not accidentally borrow flood advice
            # for an earthquake question or wait for CPU LLM generation.
            with chat_lock:
                chatbot.pending_weather_question = None
            with model_lock:
                context, sources = chatbot.retrieve_context(message)
                answer = chatbot.generate_rag_answer(message, context)
            mode = "rag"

        with chat_lock:
            # A "what about ...?" follow-up should only continue a weather
            # thread right after a weather answer, not several turns later.
            if mode != "weather":
                chatbot.last_weather_city = None
            chatbot.conversation_history.extend([
                {"role": "user", "content": message},
                {"role": "assistant", "content": answer},
            ])
            del chatbot.conversation_history[:-HISTORY_LIMIT]

        return ChatResponse(answer=answer, sources=sources, mode=mode)

    except Exception:
        print("ERROR while processing /api/chat:")
        traceback.print_exc()
        return ChatResponse(
            answer=(
                "I couldn't process that message. "
                "Please check the API terminal for the detailed error."
            ),
            sources=[],
            mode="error",
        )


@app.post("/api/clear")
def clear_conversation():
    with chat_lock:
        chatbot.conversation_history.clear()
        chatbot.last_weather_city = None
        chatbot.pending_weather_question = None

    return {
        "status": "ok",
        "message": "Conversation cleared.",
    }


def run_vision_model(prompt: str, model_image: bytes):
    """Call the configured local vision model for visual observations only.

    This call should never generate safety instructions. The independent,
    reviewed rules in image_safety.py determine precautionary actions.
    """
    with model_lock:
        return ollama.chat(
            model=VISION_MODEL,
            messages=[
                {
                    "role": "user",
                    "content": prompt,
                    "images": [model_image],
                }
            ],
            options={
                "num_predict": 120,
                "temperature": 0,
            },
            keep_alive="5m",
        )


@app.post("/api/analyze-image")
async def analyze_image(
    image: UploadFile = File(...),
    question: str = Form(
        "What hazards are visible, and what should I do next?"
    ),
):
    allowed_types = {"image/jpeg", "image/png", "image/webp"}

    if image.content_type not in allowed_types:
        await image.close()
        raise HTTPException(
            status_code=415,
            detail="Upload a JPG, PNG, or WEBP image.",
        )

    try:
        image_bytes = await image.read(MAX_IMAGE_BYTES + 1)
    finally:
        await image.close()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Image must be 5 MB or smaller.",
        )

    # Validate image contents, correct orientation, and downsize for CPU use.
    try:
        with Image.open(BytesIO(image_bytes)) as img:
            if img.width * img.height > 20_000_000:
                raise HTTPException(status_code=413, detail="Image dimensions are too large.")
            img.verify()

        with Image.open(BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            img.thumbnail((VISION_IMAGE_SIDE, VISION_IMAGE_SIDE))

            if img.mode != "RGB":
                img = img.convert("RGB")

            optimized = BytesIO()
            img.save(
                optimized,
                format="JPEG",
                quality=88,
                optimize=True,
            )
            model_image = optimized.getvalue()

    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image.",
        )

    # A concise open-ended visual question works better than a long list of
    # instructions on small models. Avoid asking the model for risk ratings,
    # causes, evacuation routes, or treatments: the rules supply precautions.
    observation_prompts = (
        "Describe this photograph in ONE factual sentence (10-35 words). "
        "Include the most important VISIBLE details: water and where it is, "
        "burning flames or smoke, damaged buildings, exposed soil or sliding "
        "earth, debris, or ordinary surroundings if seen. "
        "Do not invent an event or cause. No safety advice, no yes/no answers.",
        "What do you actually see in the photograph? "
        "Describe the main objects AND their condition in one clear short "
        "sentence. If any building has collapsed, say collapsed. "
        "If water surrounds houses, say so. If there is no visible damage, "
        "describe the ordinary scene instead. No lists or advice.",
    )

    try:
        answer = ""
        first_caption_was_garbled = False
        for attempt, prompt in enumerate(observation_prompts, start=1):
            result = await run_in_threadpool(run_vision_model, prompt, model_image)
            answer = str((result.get("message") or {}).get("content") or "").strip()
            print(f"[ClimaNest vision] attempt {attempt}: {answer[:160]!r}")
            if attempt == 1:
                first_caption_was_garbled = is_garbled_observation(answer)
            if is_usable_observation(answer):
                break
        else:
            # Tell the frontend why the request failed, not that the photo
            # contains no hazards. A reported active emergency still gets
            # reviewed, user-report-only guidance as a fallback.
            fallback = assess_image("", question)
            if fallback["hazard_type"] != "analysis_unavailable":
                return {**fallback, "mode": "image", "sources": [], "analysis_model": VISION_MODEL}
            raise HTTPException(
                status_code=503,
                detail=(
                    f"The vision model ({VISION_MODEL}) returned no usable image description "
                    "after two attempts. No visual risk assessment was made. "
                    "Describe the hazard in text "
                    "for reviewed safety guidance."
                ),
            )

        # An unreliable first caption may mention flames, firefighters or
        # other hazard clues. A second "ordinary room" caption cannot prove
        # absence of a hazard: avoid returning a reassuring classification.
        if first_caption_was_garbled and assess_image(answer, question)["hazard_type"] == "unidentified":
            raise HTTPException(
                status_code=422,
                detail=(
                    "The vision model produced inconsistent or repetitive image descriptions. "
                    "No hazard level was determined. Please describe what is visible "
                    "or try a clearer original photo. For immediate danger, contact "
                    "local emergency services."
                ),
            )

        # Visually obvious water can coexist with a hallucinated background fire.
        # Confirm an unusual multi-hazard description once before letting fire
        # take priority. Treat an inconclusive answer as uncertain, not as
        # proof that flames are present or absent.
        fire_unconfirmed = False
        fire_flood_probed = False
        if needs_fire_flood_check(answer, question):
            fire_flood_probed = True
            check = await run_in_threadpool(
                run_vision_model,
                "Look directly at the PHOTO, not a previous description. "
                "Are actual open flames or smoke visibly present, and is "
                "floodwater visible? Reply with only one of these labels: "
                "FLOOD_ONLY (water, no visible flames or smoke); "
                "FIRE_AND_FLOOD (both clearly visible); "
                "FIRE_ONLY (flames/smoke but no floodwater); "
                "UNCLEAR (cannot verify). Do not guess from sunlight, "
                "orange clouds, reflections or dark shadows.",
                model_image,
            )
            verdict = str((check.get("message") or {}).get("content") or "").strip().upper()
            print(f"[ClimaNest vision] fire/flood check: {verdict[:100]!r}")
            norm = re.sub(r"[^A-Z_]+", "_", verdict).strip("_")
            if norm == "FIRE_AND_FLOOD":
                # Keep both hazards. The actions cover both dangers.
                pass
            else:
                # Preserve the independently described visible water, while
                # removing a *single unconfirmed fire claim* from the caption.
                clauses = [c.strip() for c in re.split(r"[,;]", answer)]
                nonfire = [c for c in clauses if not re.search(
                    r"\b(?:fire|flames?|smoke|burning|blaze)\b", c, re.I)]
                candidate = ", ".join(nonfire).strip(" ,.;")
                if assess_image(candidate, question)["hazard_type"] not in {
                    "flood", "indoor_flood", "river_surge"}:
                    candidate = "Floodwater is visible in the scene."
                answer = candidate.rstrip(".") + "."
                fire_unconfirmed = norm != "FLOOD_ONLY"

        # A close-up of peeling or crumbling plaster should not be reported
        # as a collapsed building, nor as no hazard. Seek surface detail once
        # when Qwen only says 'damaged building' without describing material.
        if needs_wall_check(answer, question):
            check = await run_in_threadpool(
                run_vision_model,
                "Describe only the damaged material in this close-up photo. "
                "Is it visibly peeling/flaking plaster or paint, crumbling "
                "masonry, large structural cracks, or something else? "
                "Describe the visible material and condition in one factual "
                "sentence. Do not guess a disaster cause.",
                model_image,
            )
            surface_text = str((check.get("message") or {}).get("content") or "").strip()
            print(f"[ClimaNest vision] wall check: {surface_text[:160]!r}")
            if is_usable_observation(surface_text):
                checked_category = assess_image(surface_text, question)["hazard_type"]
                if checked_category in {"surface_damage", "structural_cracks"}:
                    answer = surface_text
            # Otherwise retain a cautious building-damage assessment.

        # A clearly described responder scene can be reported cautiously;
        # firefighter clothing alone is not proof of an active fire.
        # When a visual description is *unclassified* but refers to terrain,
        # dry land or implausible "broken urns", ask a ground-focused question.
        # One extra inference at most; keep normal rooms, confirmed flooding,
        # and structural collapses on the original fast path.
        if needs_surface_check(answer, question):
            surface_result = await run_in_threadpool(
                run_vision_model,
                "Describe the ground surface and surrounding landscape visible "
                "in this photo in one simple factual sentence. "
                "Are there large cracks in bare soil or earth? "
                "Do not guess the cause, name hazards, or give advice.",
                model_image,
            )
            surface_text = str((surface_result.get("message") or {}).get("content") or "").strip()
            print(f"[ClimaNest vision] terrain check: {surface_text[:160]!r}")
            if is_usable_observation(surface_text):
                surface_assessment = assess_image(surface_text, question)
                # Accept only the terrain categories requested by this
                # focused check. An unrelated second caption (e.g. "fire")
                # is a conflict, not proof of a newly discovered hazard.
                if surface_assessment["hazard_type"] in {"dry_ground", "slope_instability"}:
                    answer = surface_text
                else:
                    # Two conflicting low-confidence descriptions cannot
                    # justify a reassuring 'no obvious hazard' result.
                    raise HTTPException(
                        status_code=422,
                        detail=(
                            "The image model could not identify the ground "
                            "conditions reliably. No hazard rating was made. "
                            "Please describe what you see (for example, "
                            "'wide cracks in dry soil') or upload a clearer photo."
                        ),
                    )
            else:
                raise HTTPException(
                    status_code=422,
                    detail=(
                        "The vision model could not describe the terrain. "
                        "No hazard rating was made. Please describe the "
                        "visible conditions or upload a clearer photo."
                    ),
                )

        # Mixed debris/rescue scenes: the first caption may omit the river
        # or the exposed slope. A single targeted check can add evidence.
        # Never reinterpret a response of "No" as a safe scene.
        if needs_scene_check(answer, question):
            scene_result = await run_in_threadpool(
                run_vision_model,
                "Describe the terrain immediately around the logs or debris "
                "in one short sentence. Mention a river, rushing muddy water, "
                "a landslide scar or an exposed steep slope ONLY if visible. "
                "Otherwise describe the dry ground. No yes/no answers, no advice.",
                model_image,
            )
            scene_text = str((scene_result.get("message") or {}).get("content") or "").strip()
            print(f"[ClimaNest vision] debris check: {scene_text[:160]!r}")
            if is_usable_observation(scene_text):
                scene_kind = assess_image(scene_text, question)["hazard_type"]
                if scene_kind in {"landslide_debris", "slope_instability", "river_surge", "flood"}:
                    answer = answer + " " + scene_text
            # If no new evidence is returned, keep the visible debris
            # precautions rather than a misleading 'no hazard' label.

        # When a vision caption claims flooding of a *damaged building*, request
        # one focused visual check. Ordinary photos need only one inference.
        # An ambiguity remains an uncertainty, not a verified classification.
        if (not fire_flood_probed) and (
            "flood" in answer.lower() or "water" in answer.lower()
        ) and any(word in answer.lower() for word in ("damaged", "destroyed", "building", "house")) \
          and any(word in answer.lower() for word in ("damaged", "destroyed", "collapse", "debris")) \
          and not chatbot.detect_emergency_intent(question):
            check = await run_in_threadpool(
                run_vision_model,
                "Look only at the actual photo. Which is unmistakably visible? "
                "Reply with exactly one label: "
                "COLLAPSED_CONCRETE if broken building slabs/rubble without visible water; "
                "VISIBLE_WATER if standing liquid floodwater without building collapse; "
                "BOTH if both are clear; UNKNOWN if uncertain. Do not infer causes.",
                model_image,
            )
            check_text = check.get("message", {}).get("content", "").strip().upper()
            if (
                "COLLAPSED_CONCRETE" in check_text
                or (re.search(r"\b(?:collapsed|collapse|rubble|broken slabs|exposed rebar)\b", check_text)
                    and not re.search(r"(?<!NO_)\bBOTH\b", check_text))
            ) and not re.search(r"\bBOTH\b", check_text):
                answer = "Collapsed building sections, broken concrete slabs and rubble."
            elif "UNKNOWN" in check_text:
                answer = "A damaged building with an unclear cause and uncertain water presence."

        assessment = assess_image(answer, question)
        if fire_unconfirmed:
            advisory = ("Possible fire was mentioned in one model description but "
                        "could not be confirmed. If you see flames or smoke, "
                        "keep clear and contact emergency services from safety.")
            assessment["answer"] += "\nNote: " + advisory
            assessment["warning"] = assessment.get("warning", "") + " " + advisory
        return {
            **assessment,
            "mode": "image",
            "sources": [],
            "analysis_model": VISION_MODEL,
        }

    except HTTPException:
        raise
    except Exception:
        print("ERROR while processing /api/analyze-image:")
        traceback.print_exc()
        raise HTTPException(
            status_code=503,
            detail=(
                "Local image analysis failed. Confirm Ollama is running and "
                f"install the selected vision model with: ollama pull {VISION_MODEL}. "
                "If there is an emergency, contact local emergency services "
                "without waiting for image analysis."
            ),
        )
