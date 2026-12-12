"""Quick local speed check of ClimaNest's RAG and Ollama models.

Usage (from C:\\climanest_chatbot with your .venv active):
    python ClimaNest_Quick_Performance_Check.py
    python ClimaNest_Quick_Performance_Check.py --image "C:\\path\\to\\photo.jpg"

No test_photos folder, labelled data, running FastAPI server or internet is needed.
This is a latency/throughput diagnostic, NOT a measure of model accuracy.
"""

import argparse
from io import BytesIO
from pathlib import Path
from time import perf_counter
import traceback

import ollama
from PIL import Image, ImageDraw

MODEL_TEXT = "llama3.2:3b"
VISION_MODELS = ("moondream:latest", "qwen2.5vl:3b")
TEXT_QUESTION = "In two short sentences, explain why rainwater drainage matters in cities."
VISION_QUESTION = "Describe the main visible objects and conditions in one sentence."
RAG_QUESTION = "What precautions help reduce flooding damage in residential buildings?"


def get_field(response, key, default=None):
    if isinstance(response, dict):
        return response.get(key, default)
    return getattr(response, key, default)


def demo_image():
    """Synthetic geometry to benchmark image handling; NOT an accuracy test."""
    im = Image.new("RGB", (896, 640), "#c7dfed")
    draw = ImageDraw.Draw(im)
    draw.rectangle((0, 420, 896, 640), fill="#a78b68")
    for x, w in [(65, 215), (360, 185), (620, 200)]:
        draw.rectangle((x, 160, x + w, 470), fill="#ddd8cf", outline="#555555", width=4)
        draw.polygon([(x - 12, 160), (x + w//2, 75), (x + w + 12, 160)], fill="#785e50")
        for wx in range(x+25, x+w-20, 55):
            draw.rectangle((wx, 205, wx + 25, 245), fill="#7294aa", outline="#40576b", width=2)
    b = BytesIO()
    im.save(b, format="PNG")
    return b.getvalue()


def use_image(path):
    if path is None:
        print("Vision input: generated illustration (same image to both models; speed ONLY).")
        return demo_image()
    p = Path(path)
    with Image.open(p) as source:
        source = source.convert("RGB")
        source.thumbnail((896, 896))
        b = BytesIO()
        source.save(b, format="PNG")
    print(f"Vision input: {p.name} (same image to both models).")
    return b.getvalue()


def measure_model(model, messages):
    start = perf_counter()
    response = ollama.chat(
        model=model,
        messages=messages,
        options={"num_predict": 64, "temperature": 0},
        keep_alive="2m",
    )
    wall_s = perf_counter() - start
    load_ns = get_field(response, "load_duration") or 0
    eval_ns = get_field(response, "eval_duration") or 0
    tokens = get_field(response, "eval_count") or 0
    prompt_tokens = get_field(response, "prompt_eval_count") or 0
    throughput = (tokens * 1e9 / eval_ns) if eval_ns else None
    message = get_field(response, "message", {})
    answer = get_field(message, "content", "") or ""
    return {
        "wall_s": wall_s,
        "load_s": load_ns / 1e9,
        "output_tokens": tokens,
        "input_tokens": prompt_tokens,
        "tok_s": throughput,
        "answer": str(answer),
    }


def measure_rag():
    # Invoke the real ClimaNest retrieval and generation functions, not a mocked test.
    import rag_chatbot
    t0 = perf_counter()
    rag_chatbot.initialize()
    startup_s = perf_counter() - t0
    t1 = perf_counter()
    context, sources = rag_chatbot.retrieve_context(RAG_QUESTION)
    retrieval_s = perf_counter() - t1
    if not context.strip():
        return {"startup_s": startup_s, "retrieval_s": retrieval_s,
                "generation_s": None, "sources": sources, "answer": "No relevant context found."}
    t2 = perf_counter()
    answer = rag_chatbot.generate_rag_answer(RAG_QUESTION, context)
    generation_s = perf_counter() - t2
    return {"startup_s": startup_s, "retrieval_s": retrieval_s,
            "generation_s": generation_s, "sources": sources, "answer": answer}


def main():
    parser = argparse.ArgumentParser(description="ClimaNest local model + RAG speed check")
    parser.add_argument("--image", help="Optional real JPG/PNG/WEBP; no dataset folder needed")
    args = parser.parse_args()
    print("\nClimaNest QUICK PERFORMANCE CHECK")
    print("Measures response time, load time, tokens/sec and RAG latency—not accuracy.\n")
    image_bytes = use_image(args.image)
    output = ["ClimaNest QUICK PERFORMANCE CHECK", "Speed only; accuracy NOT measured."]

    cases = [(MODEL_TEXT, [{"role": "user", "content": TEXT_QUESTION}])]
    cases += [
        (name, [{"role": "user", "content": VISION_QUESTION, "images": [image_bytes]}])
        for name in VISION_MODELS
    ]
    for model, messages in cases:
        print(f"\nTesting {model} (first call can include model loading)...", flush=True)
        try:
            m = measure_model(model, messages)
            speed = f"{m['tok_s']:.1f} generated tokens/s" if m["tok_s"] is not None else "token speed unavailable"
            line = (f"{model}: {m['wall_s']:.1f}s elapsed | "
                    f"{m['load_s']:.1f}s model load | {speed} | "
                    f"{m['output_tokens']} output tokens")
            print(line)
            print("  Short response:", " ".join(m["answer"].split())[:110] or "(empty)")
            output.append(line)
        except Exception as exc:
            line = f"{model}: ERROR: {exc}"
            print(line)
            output.append(line)

    print("\nTesting the actual ClimaNest RAG functions...", flush=True)
    try:
        r = measure_rag()
        line = (f"RAG: initialization {r['startup_s']:.1f}s | "
                f"retrieval {r['retrieval_s']:.2f}s | "
                f"generation {r['generation_s']:.1f}s" if r["generation_s"] is not None else
                f"RAG: initialization {r['startup_s']:.1f}s | "
                f"retrieval {r['retrieval_s']:.2f}s | generation NOT TESTED (no relevant context)")
        print(line)
        print("  Retrieved sources:", ", ".join(r["sources"]) or "none")
        output.append(line)
        output.append("RAG retrieved sources: " + (", ".join(r["sources"]) or "none"))
    except Exception as exc:
        line = f"RAG: ERROR: {exc}"
        print(line)
        output.append(line)
        print("  Check that chroma_db was ingested and the script is in your project root.")

    destination = Path("climanest_performance_report.txt")
    destination.write_text("\n".join(output) + "\n", encoding="utf-8")
    print(f"\nSaved report: {destination.resolve()}")
    print("Note: a single run is an approximate benchmark. Repeat for stable comparisons.")
    print("To measure image recognition ACCURACY, you need images with verified labels.")


if __name__ == "__main__":
    main()
