import os
import io
import sys
import time
import random
import traceback
import logging
from pathlib import Path

# Force UTF-8 encoding on Windows console to avoid UnicodeEncodeError with emojis
if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

from flask import Flask, request, jsonify
from flask_cors import CORS

import numpy as np
from PIL import Image
from dotenv import load_dotenv

# Firestore search
from firestore_search import find_best_match
from disaster_precautions import DISASTER_PRECAUTIONS  # High/Low/Normal

# TensorFlow
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
tf = None
try:
    import tensorflow as tf
    tf.config.threading.set_intra_op_parallelism_threads(1)
    tf.config.threading.set_inter_op_parallelism_threads(1)
except Exception as e:
    tf = None
    print(f"[WARN] TensorFlow import skipped or failed: {e}")

# OpenAI
from openai import OpenAI

# Flask App
app = Flask(__name__)
CORS(app, origins=["*"], allow_headers=["*"])
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# --- Load Disaster Impact Model ---
model = None
class_labels = []
if tf is not None:
    try:
        model_file = BASE_DIR / "flood_impact_mobilenetv2.h5"
        labels_file = BASE_DIR / "flood_impact_class_labels.txt"
        if model_file.exists():
            model = tf.keras.models.load_model(str(model_file))
        if labels_file.exists():
            with open(labels_file, encoding="utf-8") as f:
                class_labels = [line.strip() for line in f if line.strip()]
        print("✅ Disaster impact model loaded:", class_labels)
    except Exception as e:
        print(f"⚠️ Model load error: {e}")

# OpenAI client
openai_client = OpenAI()
def _has_openai_key(): return bool(os.getenv("OPENAI_API_KEY"))

# CSV Knowledge Base
def load_csv_knowledge(csv_filename="hello.csv"):
    records = []
    backend_dir = Path(__file__).resolve().parents[1]
    candidate_paths = [
        backend_dir / csv_filename,
        backend_dir / "resources" / csv_filename,
        backend_dir / "src" / "main" / "resources" / csv_filename,
    ]
    csv_file = next((p for p in candidate_paths if p.exists()), None)
    if not csv_file: return records
    try:
        import csv
        with open(csv_file, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                q = (row.get("query") or row.get("question") or "").strip()
                a = (row.get("advice") or row.get("expected_response") or row.get("answer") or "").strip()
                if q or a: records.append({"query": q, "advice": a})
    except Exception as e:
        print(f"⚠️ CSV load error: {e}")
    return records

CSV_KB = load_csv_knowledge()

# --- Helpers ---
def _tokenize(text: str):
    return [t for t in "".join([c.lower() if c.isalnum() else " " for c in text]).split() if t]

def _score_query_similarity(user_query: str, kb_query: str) -> float:
    uq, kq = _tokenize(user_query), _tokenize(kb_query)
    if not uq or not kq: return 0.0
    overlap = sum(1.0 for t in kq if t in set(uq))
    return overlap / np.sqrt(len(kq) + len(uq)) if overlap > 0 else 0.0

def generate_natural_emergency_response(user_query, detected_disaster, impact_tag, precautions_list, kb_answer=None):
    q_lower = user_query.lower()
    
    # Extract location if mentioned in query
    loc_mention = ""
    if "pimple gurav" in q_lower or "kavita" in q_lower:
        loc_mention = "near Kavita Residency, Pimple Gurav"
    elif "hinjawadi" in q_lower or "i2it" in q_lower or "campus" in q_lower:
        loc_mention = "on the I²IT Hinjawadi Campus"
    
    intros_fire = [
        f"🚨 **Emergency Directive (Fire Outbreak)**: Fire hazard reported{(' ' + loc_mention) if loc_mention else ''}. Keep calm, drop low to avoid rising toxic smoke, and evacuate immediately via the nearest external exit.",
        f"🔥 **Active Fire Incident Alert**: Thermal and smoke hazards are active{(' ' + loc_mention) if loc_mention else ''}. Do not attempt to use elevators or delay to collect personal items.",
        f"⚠️ **Urgent Fire Directives**: Fast and orderly egress is paramount. Cover your mouth and nose with a damp cloth if smoke is encountered in corridors."
    ]
    
    intros_flood = [
        f"🌊 **Flash Flood Emergency Advisory**: Rapidly accumulating floodwaters reported{(' ' + loc_mention) if loc_mention else ''}. Move immediately to upper floors or higher ground.",
        f"⚠️ **Inundation Hazard Warning**: Submerged pathways and moving currents detected{(' ' + loc_mention) if loc_mention else ''}. Cut main electrical circuit breakers before evacuating.",
        f"🌊 **Emergency Flood Directives**: Water currents carry heavy drag. Do not attempt to walk, wade, or drive through flowing water deeper than ankle level."
    ]
    
    intros_quake = [
        f"🏢 **Earthquake Resilience Protocol**: Tremors detected{(' ' + loc_mention) if loc_mention else ''}. DROP, COVER, and HOLD ON beneath a sturdy desk or interior structural wall.",
        f"⚠️ **Seismic Shock Advisory**: Stay clear of exterior glass facades, heavy lighting fixtures, and power lines. Be prepared for strong secondary aftershocks.",
        f"🏢 **Emergency Quake Directives**: Shield your head and neck immediately. When shaking stops, exit cautiously using designated stairs—never use elevators."
    ]
    
    intros_trapped = [
        f"🚨 **CRITICAL DIRECTIVE — SHELTER IN PLACE**: All exterior evacuation corridors are compromised{(' ' + loc_mention) if loc_mention else ''}. Do NOT push into active hazard zones.",
        f"🛡️ **Trapped Evacuee Protocol Active**: Accessible routes are blocked. Enclose yourself in a secure interior room, seal gaps under doors with damp cloth, and prepare signaling.",
        f"🆘 **Emergency Rescue Telemetry Active**: Egress paths obstructed. Rescue teams have been notified. Stay sheltered in place, conserve phone battery, and await NDRF extraction."
    ]
    
    intros_general = [
        f"🟢 **Rescue Buddy Safety Briefing**: Connected to live disaster resilience monitoring{(' for ' + loc_mention) if loc_mention else ''}. Here are your immediate safety directives:",
        f"💡 **Emergency Preparedness Directives**: Resilient planning protects lives. Review these key safety measures tailored for your surroundings:",
        f"🛡️ **Climate Resilience Protocol**: Active safety protocols are operational. Keep your family emergency grab-bag ready and follow these steps:"
    ]
    
    if detected_disaster == "fire":
        intro = random.choice(intros_fire)
        actions = [
            "**Crawl Low Under Smoke:** The breathable air layer remains 30–60 cm above the floor during a structure fire.",
            "**Test Doors Before Opening:** Feel door handles with the back of your hand. If hot, leave it closed and use an alternate exit.",
            "**Assemble at Safe Haven:** Once outside, proceed directly to the designated Assembly Ground and never re-enter the building."
        ]
    elif detected_disaster == "flood":
        intro = random.choice(intros_flood)
        actions = [
            "**Seek Vertical Elevation:** Relocate to the highest accessible dry floor or designated storm shelter immediately.",
            "**Isolate Utilities:** Shut off electrical mains and LPG gas cylinders to eliminate electrocution and blast hazards.",
            "**Avoid Flowing Currents:** Even 15 cm of rapid water can sweep an adult off their feet; 30 cm can float vehicles."
        ]
    elif detected_disaster == "earthquake":
        intro = random.choice(intros_quake)
        actions = [
            "**Drop, Cover, and Hold On:** Crouch beneath heavy furniture. Cover your head and hold tight until ground shaking ceases.",
            "**Evacuate to Open Grounds:** Move to open assembly areas away from facades, signs, and high-voltage transmission lines.",
            "**Inspect for Secondary Risks:** Sniff for gas odors and check for frayed electrical wires before restoring any appliance."
        ]
    elif detected_disaster == "trapped":
        intro = random.choice(intros_trapped)
        actions = [
            "**Enclose and Seal Your Room:** Close all doors. Stuff towels or cloth (dampened if possible) into cracks and vents to block smoke/water.",
            "**Transmit SOS Beacon:** Press the red SOS beacon on your ResQMap interface to broadcast exact GPS telemetry to emergency responders.",
            "**Signal for Extraction:** Hang a brightly colored cloth or reflect a phone flashlight out an exterior window to alert rescue teams."
        ]
    else:
        intro = random.choice(intros_general)
        actions = [
            "**Maintain an Emergency Grab-Bag:** Include 3 days of drinking water, non-perishable food, flashlight, power bank, and a basic first-aid kit.",
            "**Know Your Evacuation Arteries:** Familiarize yourself with at least two distinct exit pathways to designated safe assembly zones.",
            "**Save Critical Emergency Dispatch Numbers:** Police (112), Fire Brigade (101), Ambulance (108), Disaster Management Helpline (1078)."
        ]
        
    random.shuffle(actions)
    
    response_parts = [intro, "\n**Immediate Action Plan:**"]
    for i, act in enumerate(actions, 1):
        response_parts.append(f"{i}. {act}")
        
    if kb_answer:
        response_parts.append(f"\n📌 **Localized Safety Standard:**\n{kb_answer}")
        
    if precautions_list:
        sample_precautions = random.sample(precautions_list, min(3, len(precautions_list)))
        response_parts.append("\n🛡️ **Critical Safety Precautions:**")
        for p in sample_precautions:
            response_parts.append(f"• {p}")
            
    response_parts.append("\n📞 **Emergency Responders on Call:** Dial **112** (National Emergency) or **101** (Fire) for immediate dispatch.")
    
    return "\n".join(response_parts)

def get_ai_response(messages, fallback_text="AI fallback failed.", temperature=0.7):
    if not _has_openai_key(): return fallback_text
    try:
        resp = openai_client.chat.completions.create(
            model="gpt-4o-mini", messages=messages, temperature=temperature, max_tokens=600
        )
        return (resp.choices[0].message.content or "").strip()
    except Exception as e:
        print("⚠️ OpenAI error (using dynamic situational generator):", e)
        return fallback_text

# --- Health Check ---
@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "time": int(time.time()),
        "openai_key": _has_openai_key(),
        "csv_kb_size": len(CSV_KB),
        "model_loaded": model is not None,
        "class_labels": class_labels
    })

# --- Smart Chat ---
@app.route("/smart_chat", methods=["POST"])
def smart_chat():
    try:
        image_file = request.files.get("image")
        user_query = request.form.get("query", "").strip()

        # --- If image uploaded ---
        if image_file:
            try:
                img = Image.open(image_file.stream).convert("RGB")
                img = img.resize((128, 128))
                img_array = np.array(img) / 255.0
                img_array = np.expand_dims(img_array, axis=0)

                # Model prediction
                prediction = model.predict(img_array)
                predicted_idx = int(np.argmax(prediction))
                predicted_impact = class_labels[predicted_idx]
                confidence = float(np.max(prediction))

                # Rename labels
                if predicted_impact.lower() == "normal":
                    predicted_impact = "Normal Cases"
                elif predicted_impact.lower() == "low":
                    predicted_impact = "Low Impact"
                elif predicted_impact.lower() == "high":
                    predicted_impact = "High Impact"

                # --- Get precautions ---
                impact_key = predicted_impact.replace(" Cases", "").replace(" Impact", "")
                precautions_list = []

                if impact_key in DISASTER_PRECAUTIONS:
                    impact_data = DISASTER_PRECAUTIONS[impact_key]
                    # Flatten all disaster-type lists
                    for disaster_type, tips in impact_data.items():
                        precautions_list.extend(tips)
                else:
                    precautions_list = DISASTER_PRECAUTIONS.get("Normal", {}).get("general", [])

                precautions_str = ", ".join(precautions_list)

                # --- AI analysis text ---
                if "High" in predicted_impact:
                    ai_text = (
                        f"⚠️ High Impact detected with {confidence*100:.2f}% confidence. "
                        f"Take immediate action and follow the precautions carefully."
                    )
                elif "Low" in predicted_impact:
                    ai_text = (
                        f"ℹ️ Low Impact detected ({confidence*100:.2f}%). "
                        f"Stay cautious, monitor the situation, and follow the recommended precautions."
                    )
                else:
                    ai_text = (
                        f"✅ Normal situation detected. Minimal risks observed. "
                        f"Follow basic precautions."
                    )

                return jsonify({
                    "type": "image",
                    "prediction": predicted_impact,
                    "impact": f"{predicted_impact} ({confidence*100:.2f}%)",
                    "confidence": confidence,
                    "precautions": precautions_list,
                    "ai_analysis": ai_text
                })

            except Exception as e:
                traceback.print_exc()
                return jsonify({"error": f"Image processing failed: {e}"}), 500

        # --- If text query ---
        if user_query:
            best_s = 0.0
            kb_answer = None

            try:
                best_doc, fs_score = find_best_match(user_query)
                if best_doc:
                    kb_answer = best_doc.get("advice") or best_doc.get("expected_response")
                    best_s = float(fs_score)
            except:
                pass

            if not kb_answer:
                for row in CSV_KB:
                    s = _score_query_similarity(user_query, row.get("query", ""))
                    if s > best_s:
                        best_s = s
                        kb_answer = row.get("advice")

            # --- Detect Disaster Context dynamically from Query ---
            q_lower = user_query.lower()
            detected_disaster = "general"
            impact_tag = "Normal Safety Advisory"

            if any(k in q_lower for k in ["fire", "smoke", "flame", "extinguish", "burn"]):
                detected_disaster = "fire"
                impact_tag = "Active Fire Emergency (High Priority)"
            elif any(k in q_lower for k in ["flood", "waterlog", "submerge", "water level", "drown", "flash flood"]):
                detected_disaster = "flood"
                impact_tag = "Flood Inundation Warning (High Priority)"
            elif any(k in q_lower for k in ["quake", "earthquake", "tremor", "aftershock", "rubble", "collapse"]):
                detected_disaster = "earthquake"
                impact_tag = "Earthquake & Aftershock Hazard"
            elif any(k in q_lower for k in ["trapped", "blocked", "barrier", "shelter in place", "can't leave", "stuck"]):
                detected_disaster = "trapped"
                impact_tag = "Critical Shelter-In-Place Directive"
            elif any(k in q_lower for k in ["landslide", "mudslide", "rockfall", "slope"]):
                detected_disaster = "landslide"
                impact_tag = "Landslide Alert"

            # Determine precautions pool
            precautions_list = []
            if detected_disaster in ["fire", "flood", "earthquake", "landslide"]:
                precautions_list = DISASTER_PRECAUTIONS.get("High Impact", {}).get(detected_disaster, [])
            elif detected_disaster == "trapped":
                precautions_list = [
                    "Shelter in place immediately; avoid proceeding into compromised corridors.",
                    "Seal door gaps with damp cloth to block toxic smoke or water.",
                    "Broadcast GPS distress beacon to NDRF & Campus dispatch.",
                    "Stay low to the floor where air is cooler and cleaner.",
                    "Signal emergency personnel using a bright cloth or phone flashlight at windows."
                ]
            else:
                precautions_list = DISASTER_PRECAUTIONS.get("Normal", {}).get("general", [
                    "Monitor local weather alerts and emergency broadcasts.",
                    "Keep emergency grab-bag ready with drinking water and basic medicine.",
                    "Inspect electrical and gas connections before evacuation.",
                    "Maintain clear egress pathways in hallways and stairwells."
                ])

            base_system = (
                "You are Rescue Buddy AI, an empathetic, highly trained emergency rescue and disaster safety assistant for ClimateSafe AI. "
                "Provide clear, realistic, calm, and actionable safety guidance tailored directly to the user's specific emergency, location, or question. "
                "Speak naturally like a real emergency responder. Vary your phrasing, tone, and sentence structure naturally each time so answers do not feel canned or robotic. "
                "If the situation is urgent (fire, flood, earthquake, trapped), immediately highlight life-saving actions first, "
                "followed by structured, easy-to-read bullet points. "
                "If knowledge base reference info is provided, seamlessly incorporate relevant points in your own conversational words."
            )

            prompt_messages = [
                {"role": "system", "content": base_system}
            ]
            user_msg_content = f"User situation / question: {user_query}"
            if kb_answer:
                user_msg_content += f"\nReference Protocol: {kb_answer}"
            prompt_messages.append({"role": "user", "content": user_msg_content})

            fallback_resp = generate_natural_emergency_response(
                user_query=user_query,
                detected_disaster=detected_disaster,
                impact_tag=impact_tag,
                precautions_list=precautions_list,
                kb_answer=kb_answer
            )

            enhanced_answer = get_ai_response(
                prompt_messages,
                fallback_text=fallback_resp,
                temperature=0.7
            )

            return jsonify({
                "type": "text",
                "query": user_query,
                "answer": enhanced_answer,
                "impact": impact_tag,
                "precautions": precautions_list,
                "disaster_type": detected_disaster,
                "confidence": float(best_s),
                "source": "kb+openai" if kb_answer else "openai"
            })

        return jsonify({"error": "No image or text query received"}), 400

    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": f"Server error: {e}"}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
