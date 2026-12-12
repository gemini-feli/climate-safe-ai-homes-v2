// =======================
// ✅ Firebase Initialization
// =======================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCknYcDfvKziREdsz0hp9vG9GCqKfhVBiE",
  authDomain: "climate-safe-ai-homes-53383.firebaseapp.com",
  projectId: "climate-safe-ai-homes-53383",
  storageBucket: "climate-safe-ai-homes-53383.appspot.com",
  messagingSenderId: "1012888440445",
  appId: "1:1012888440445:web:f539750aa9f6ec4b9d6b14"
};

initializeApp(firebaseConfig);
const auth = getAuth();

// =======================
// ✅ DOM Elements
// =======================
const chatBox = document.getElementById("chatBox");
const promptInput = document.getElementById("prompt");
const sendBtn = document.getElementById("sendBtn");
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const filePreview = document.getElementById("filePreview");

let selectedFiles = [];

// =======================
// ✅ Helper Functions
// =======================
function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = role === "user" ? "chat-message user" : "chat-message ai";
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function appendEvacuationLink(scenario = "flood") {
  const evacDiv = document.createElement("div");
  evacDiv.className = "chat-message ai";
  evacDiv.style.background = "#fef2f2";
  evacDiv.style.border = "1.5px solid #f87171";
  evacDiv.style.borderRadius = "12px";
  evacDiv.style.padding = "12px 14px";
  evacDiv.style.marginTop = "8px";
  evacDiv.innerHTML = `
    <div style="color:#b91c1c; font-weight:700; margin-bottom:4px; font-size:13.5px;">
      🚨 Critical Hazard Action: Dynamic Evacuation Route Active
    </div>
    <div style="font-size:12px; color:#475569; margin-bottom:8px;">
      Our AI routing system calculated real-time hazard-safe egress paths avoiding submerged/blocked corridors.
    </div>
    <a href="map.html?scenario=${scenario}" style="display:inline-flex; align-items:center; gap:6px; background:#ef4444; color:#fff; text-decoration:none; padding:8px 14px; border-radius:8px; font-weight:700; font-size:12.5px; box-shadow:0 2px 8px rgba(239,68,68,0.35);">
      🗺️ Open Emergency Evacuation Map (${scenario.toUpperCase()}) →
    </a>
  `;
  chatBox.appendChild(evacDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function renderPreview() {
  filePreview.innerHTML = "";
  selectedFiles.forEach(file => {
    const p = document.createElement("p");
    p.textContent = file.name;
    filePreview.appendChild(p);
  });
}

// =======================
// ✅ File Upload Handling
// =======================
fileInput.addEventListener("change", () => {
  selectedFiles = Array.from(fileInput.files);
  renderPreview();
});

dropZone.addEventListener("dragover", e => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", e => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  selectedFiles = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/"));
  fileInput.files = e.dataTransfer.files;
  renderPreview();
});

// =======================
// ✅ Send Chat / Image
// =======================
async function sendChat() {
  sendBtn.disabled = true;
  const query = promptInput.value.trim();
  if (query) addMessage("user", query);
  else if (!selectedFiles.length) { sendBtn.disabled = false; return; }

  let formData = new FormData();
  selectedFiles.forEach(file => formData.append("image", file));
  if (query) formData.append("query", query);

  try {
    const res = await fetch("http://127.0.0.1:5000/smart_chat", {
      method: "POST",
      body: formData
    });
    const data = await res.json();

    if (data.type === "image") {
      let botMsg = `📸 Damage Impact: ${data.impact}\n\n📝 AI Analysis: ${data.ai_analysis}`;
      if (data.precautions && data.precautions.length) {
        botMsg += `\n\n🛡️ Key Precautions:\n` + data.precautions.slice(0, 4).map(p => `• ${p}`).join("\n");
      }
      addMessage("bot", botMsg);
      if (data.impact && data.impact.includes("High")) {
        appendEvacuationLink("flood");
      }
    } else if (data.type === "text") {
      addMessage("bot", data.answer || "No response generated.");
      const lowerQ = (query || "").toLowerCase();
      if (lowerQ.includes("evacuat") || lowerQ.includes("route") || lowerQ.includes("flood") || lowerQ.includes("fire") || lowerQ.includes("escape") || lowerQ.includes("map")) {
        const scenario = lowerQ.includes("fire") ? "fire" : "flood";
        appendEvacuationLink(scenario);
      }
    } else if (data.error) {
      addMessage("bot", `❌ Error: ${data.error}`);
    } else {
      addMessage("bot", "⚠️ Unexpected response from backend");
      console.error("Backend response:", data);
    }

  } catch (err) {
    console.error(err);
    addMessage("bot", "❌ Could not connect to backend. Is Flask running?");
  } finally {
    selectedFiles = [];
    renderPreview();
    promptInput.value = "";
    sendBtn.disabled = false;
  }
}

// =======================
// ✅ Event Listeners
// =======================
sendBtn.addEventListener("click", sendChat);
promptInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) sendChat();
});

// =========================================================================
// 🚨 AUTOMATIC RESCUE BUDDY CONTEXT FROM EVACUATION MAPS
// =========================================================================
const urlParams = new URLSearchParams(window.location.search);
const fromSource = urlParams.get("from");
const scenario = (urlParams.get("scenario") || "").toLowerCase();
const locParam = urlParams.get("loc") || "Pimple Gurav, Pune";

if (fromSource === "map" || scenario) {
  // 1. Auto-fill location field
  const locationInput = document.getElementById("location");
  if (locationInput) {
    locationInput.value = locParam;
  }

  // 2. Enable climate-specific recommendations checkbox
  const recCheckbox = document.getElementById("recommendations");
  if (recCheckbox) {
    recCheckbox.checked = true;
  }

  // 3. Define disaster-specific automatic greeting, default prompt, and interactive quick pills
  let botGreeting = "";
  let defaultPrompt = "";
  let promptChips = [];

  if (scenario === "trapped") {
    botGreeting = `🚨 RESCUE BUDDY CRITICAL ALERT:\nAll evacuation corridors from ${locParam} are completely blocked! You must SHELTER IN PLACE immediately.\n\nTell me: What is your current situation (e.g. rising smoke, water, structural collapse, injuries) so I can guide you through immediate life-saving survival steps?`;
    defaultPrompt = `I am trapped at ${locParam} with all evacuation routes blocked. What are the immediate life-saving shelter-in-place instructions?`;
    promptChips = [
      { text: "🚪 How to seal room from smoke/flood", prompt: `How should I properly seal my room against smoke and floodwater at ${locParam}?` },
      { text: "📡 How to signal rescue responders", prompt: `What is the most effective way to signal emergency rescue responders from my building at ${locParam}?` },
      { text: "🩹 Emergency first aid for trapped evacuees", prompt: `What first aid steps should I take while waiting for NDRF rescue teams at ${locParam}?` },
      { text: "🗺️ Return to Evacuation Map", action: () => window.location.href = "map.html" }
    ];
  } else if (scenario === "fire") {
    botGreeting = `🔥 RESCUE BUDDY ALERT (FIRE OUTBREAK):\nAn active fire hazard is reported on the evacuation corridor near ${locParam}!\n\nKey rules right now: Stay low beneath toxic smoke, test doors with the back of your hand before opening, and do not use elevators. What emergency precautions or route assistance do you need?`;
    defaultPrompt = `What are the immediate survival precautions and first aid steps for an active fire outbreak near ${locParam}?`;
    promptChips = [
      { text: "🔥 Smoke Inhalation Prevention", prompt: `How can I protect my breathing and prevent smoke inhalation during a fire near ${locParam}?` },
      { text: "🚪 How to check doors & escape", prompt: `How do I safely navigate smoke-filled corridors and check hot doors during a fire at ${locParam}?` },
      { text: "🧯 First Aid for Burns", prompt: `What is the correct emergency first aid for thermal burns and heat exhaustion?` },
      { text: "🗺️ Return to Evacuation Map", action: () => window.location.href = `map.html?scenario=fire` }
    ];
  } else if (scenario === "flood") {
    botGreeting = `🌊 RESCUE BUDDY ALERT (FLOOD EMERGENCY):\nRapidly rising floodwater (1.2m) has submerged access roads near ${locParam}!\n\nKey rules right now: Never walk or drive through moving water, shut off electrical main switches, and move to higher ground. How can I guide you?`;
    defaultPrompt = `What should I do if flash flood waters block my evacuation path near ${locParam}?`;
    promptChips = [
      { text: "🌊 Moving Water Dangers", prompt: `Why is it dangerous to walk in 15cm to 30cm of moving flood water, and what should I do?` },
      { text: "⚡ Electrical Hazards in Water", prompt: `How do I avoid electrical shock hazards in a waterlogged building at ${locParam}?` },
      { text: "🎒 Emergency Go-Bag Essentials", prompt: `What essential supplies should I pack right now in an emergency flood grab bag?` },
      { text: "🗺️ Return to Evacuation Map", action: () => window.location.href = `map.html?scenario=flood` }
    ];
  } else if (scenario === "quake") {
    botGreeting = `🏢 RESCUE BUDDY ALERT (EARTHQUAKE HAZARD):\nStructural damage and falling debris reported on your map near ${locParam}!\n\nKey rules right now: Drop, Cover, and Hold On. Stay away from glass windows and power lines. Beware of aftershocks. How can I assist?`;
    defaultPrompt = `How do I stay safe from aftershocks and falling debris during an earthquake near ${locParam}?`;
    promptChips = [
      { text: "⚠️ Aftershock Survival Precautions", prompt: `What precautions should I take against secondary aftershocks near ${locParam}?` },
      { text: "🩹 Crush Injury & Bleeding First Aid", prompt: `What is the immediate field first aid for crush injuries and heavy bleeding?` },
      { text: "🪟 Gas Leak & Power Inspection", prompt: `How do I safely check for gas leaks and structural damage after an earthquake?` },
      { text: "🗺️ Return to Evacuation Map", action: () => window.location.href = `map.html?scenario=quake` }
    ];
  } else {
    botGreeting = `🟢 RESCUE BUDDY AI:\nConnected to live disaster resilience map for ${locParam}.\nAll evacuation pathways are currently operational. How can I assist you with safety planning, building resilience, or disaster preparedness?`;
    defaultPrompt = `What emergency supplies and precautions should I prepare for climate risks at ${locParam}?`;
    promptChips = [
      { text: "🎒 Disaster Preparedness Kit", prompt: `What items should be in my family emergency preparedness kit for ${locParam}?` },
      { text: "🛡️ Safe Shelters Nearby", prompt: `Where are the designated emergency relief shelters and assembly grounds near ${locParam}?` },
      { text: "📞 Emergency Helplines (Pune)", prompt: `What are the emergency helpline numbers for NDRF, Fire, Police, and Ambulance in Pune?` },
      { text: "🗺️ Return to Evacuation Map", action: () => window.location.href = `map.html` }
    ];
  }

  // 4. Automatically populate the Prompt Textbox
  if (promptInput) {
    promptInput.value = defaultPrompt;
    promptInput.focus();
  }

  // 5. Add Bot Greeting & Interactive Prompt Chips to ChatBox
  setTimeout(() => {
    addMessage("bot", botGreeting);

    const chipsDiv = document.createElement("div");
    chipsDiv.className = "prompt-chips-container";

    promptChips.forEach(chip => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "prompt-chip-btn";
      btn.innerHTML = chip.text;
      btn.onclick = () => {
        if (chip.action) {
          chip.action();
        } else if (chip.prompt) {
          promptInput.value = chip.prompt;
          sendChat();
        }
      };
      chipsDiv.appendChild(btn);
    });

    chatBox.appendChild(chipsDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
  }, 300);
}
