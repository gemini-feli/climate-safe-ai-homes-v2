import ollama

SYSTEM_PROMPT = """
You are ClimaNest, an AI climate-safety assistant.

Your job is to provide clear, practical information about:
- floods
- heavy rainfall
- heatwaves
- storms
- earthquakes
- household climate risks
- emergency preparedness

Keep answers concise and easy to understand.

Important:
- Do not invent facts.
- Do not claim to know current weather conditions.
- For emergencies, advise users to follow instructions from
  official local authorities.
- If you don't know something, say so rather than making it up.
"""

messages = [
    {
        "role": "system",
        "content": SYSTEM_PROMPT
    }
]

print("=" * 55)
print("           CLIMANEST AI ASSISTANT")
print("=" * 55)
print("Type 'exit' to quit.\n")

while True:

    user_input = input("You: ")

    if user_input.lower() == "exit":
        print("ClimaNest: Goodbye!")
        break

    messages.append(
        {
            "role": "user",
            "content": user_input
        }
    )

    response = ollama.chat(
        model="llama3.2:3b",
        messages=messages
    )

    assistant_response = response["message"]["content"]

    print("\nClimaNest:", assistant_response)
    print()

    messages.append(
        {
            "role": "assistant",
            "content": assistant_response
        }
    )