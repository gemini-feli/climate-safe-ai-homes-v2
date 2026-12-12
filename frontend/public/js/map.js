// ==========================================================================
// AI DISASTER MANAGEMENT & EMERGENCY EVACUATION SYSTEM
// Final Year Engineering Project - Dynamic Hazard-Aware Routing & Simulation
// ==========================================================================

// --- CONFIG & GLOBAL STATE ------------------------------------------------
let CAMPUS_CENTER = { lat: 18.5849503, lng: 73.7377211 }; // Default I²IT Campus, Pune
let CAMPUS_ZOOM = 18;

// Current application mode: 'emergency' | 'demo' | 'edit'
let currentMode = 'emergency';

// Current active disaster scenario: 'fire' | 'flood' | 'quake' | 'clear'
let activeScenario = 'fire';

// Voice guidance setting
let voiceEnabled = true;
let isSpeaking = false;
let audioSirenActive = false;
let audioContext = null;

// User Starting Location (Evacuee)
let userPosition = null;
let userMarker = null;

// Routing & Simulation State
let activeSafeRoute = null;
let activeCompromisedRoute = null;
let evacuationPathPoints = [];
let evacueeSimMarker = null;
let simInterval = null;
let isSimulating = false;
let currentSimStepIndex = 0;

// Interactive Examiner Tools state
let pendingToolAction = null; // 'set-location' | 'block-road'
let userBlockedPoints = []; // dynamically added road blocks
let isTrappedState = false; // true when all pathways to shelters are compromised

// Campus Safety Data (Compatible with legacy features)
let campusData = {
  fireExtinguishers: [],
  exitRoutes: [],
  safeAssemblyZones: [],
  floodProneAreas: []
};

// --- INITIALIZE MAP -------------------------------------------------------
const map = L.map("map", { 
  center: CAMPUS_CENTER, 
  zoom: CAMPUS_ZOOM, 
  preferCanvas: true,
  zoomControl: false // Custom placement later
});

// Custom Zoom Control top-right
L.control.zoom({ position: 'topright' }).addTo(map);

// Base tile layers
const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 20, 
  attribution: "© OpenStreetMap contributors"
}).addTo(map);

const satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  attribution: "Esri Satellite Imagery"
});

const baseMaps = { 
  "🗺️ Street Map": osmLayer, 
  "🛰️ Satellite Imagery": satelliteLayer 
};

// Feature Layer Groups
const layerEmergencyRoutes = L.featureGroup().addTo(map);
const layerHazards = L.featureGroup().addTo(map);
const layerShelters = L.featureGroup().addTo(map);
const layerResources = L.featureGroup().addTo(map);
const layerDrawings = L.featureGroup().addTo(map); // Leaflet Draw editable layer

const overlayMaps = {
  "🟢 Safe Evacuation Routes": layerEmergencyRoutes,
  "🚨 Active Disaster Hazards": layerHazards,
  "🛡️ Safe Shelters & Assembly": layerShelters,
  "🚒 Emergency Fire & Medical": layerResources,
  "✏️ User Drawn Features": layerDrawings
};

const layerControl = L.control.layers(baseMaps, overlayMaps, { position: 'topright', collapsed: true }).addTo(map);

// --- DYNAMIC SPATIAL GRAPH BUILDER ----------------------------------------
// Creates a walkable network of corridors, perimeter paths, and shelter gates
// dynamically anchored around the map center.
function createRoadNetwork(centerLat, centerLng) {
  const isPimpleGurav = Math.abs(centerLat - 18.5871) < 0.02 && Math.abs(centerLng - 73.8130) < 0.02;

  const alphaName = isPimpleGurav 
    ? "Safe Community Ground Alpha (Pimple Gurav Open Ground)" 
    : "Safe Assembly Ground Alpha (Sports Field)";

  const betaName = isPimpleGurav 
    ? "Relief Shelter Beta (Sudarshan Community Hall)" 
    : "Relief Shelter Beta (Community Hall)";

  const gammaName = isPimpleGurav 
    ? "Medical Triage Post Gamma (Primary Health Center)" 
    : "Medical Triage Post Gamma (South Clinic)";

  // Key Graph Nodes (Waypoints) scaled cleanly around center
  const nodes = {
    // Starting Building Areas
    "user_start":    { id: "user_start", name: isPimpleGurav ? "Kavita Residency, Pimple Gurav" : "Current Citizen Location", coords: [centerLat, centerLng] },
    "central_foyer": { id: "central_foyer", name: isPimpleGurav ? "Main Society Entrance Road" : "Central Building Corridor", coords: [centerLat + 0.00035, centerLng] },
    "east_corridor": { id: "east_corridor", name: isPimpleGurav ? "East Society Lane" : "East Wing Walkway", coords: [centerLat, centerLng + 0.00055] },
    "west_corridor": { id: "west_corridor", name: isPimpleGurav ? "West Bypass Lane" : "West Wing Walkway", coords: [centerLat, centerLng - 0.00055] },
    "south_gate":    { id: "south_gate", name: isPimpleGurav ? "South Ring Road Junction" : "South Avenue Junction", coords: [centerLat - 0.00055, centerLng] },
    
    // Perimeter Detour Nodes
    "north_perimeter": { id: "north_perimeter", name: isPimpleGurav ? "North Sudarshan Nagar Road" : "North Perimeter Road", coords: [centerLat + 0.0009, centerLng] },
    "east_perimeter":  { id: "east_perimeter", name: isPimpleGurav ? "East Main Thoroughfare" : "East Outer Parkway", coords: [centerLat + 0.0004, centerLng + 0.0009] },
    "west_perimeter":  { id: "west_perimeter", name: isPimpleGurav ? "West Colony Walkway" : "West Open Corridor", coords: [centerLat + 0.0004, centerLng - 0.0009] },
    "northeast_hub":   { id: "northeast_hub", name: "Northeast Evac Junction", coords: [centerLat + 0.0009, centerLng + 0.0009] },
    "northwest_hub":   { id: "northwest_hub", name: "Northwest Evac Junction", coords: [centerLat + 0.0009, centerLng - 0.0009] },

    // Shelters & Assembly Zones (Destinations)
    "shelter_alpha": { 
      id: "shelter_alpha", 
      name: alphaName, 
      coords: [centerLat + 0.0013, centerLng + 0.0013],
      type: "shelter",
      capacity: "Open • Capacity: 85%"
    },
    "shelter_beta": { 
      id: "shelter_beta", 
      name: betaName, 
      coords: [centerLat + 0.0013, centerLng - 0.0013],
      type: "shelter",
      capacity: "Open • Capacity: 40%"
    },
    "shelter_gamma": { 
      id: "shelter_gamma", 
      name: gammaName, 
      coords: [centerLat - 0.0011, centerLng + 0.0004],
      type: "shelter",
      capacity: "Operational • Trauma Care"
    }
  };

  // Undirected Walkways / Road Edges between nodes
  const edges = [
    // Interior routes
    { from: "user_start", to: "central_foyer", desc: "Main Central Corridor" },
    { from: "user_start", to: "east_corridor", desc: "East Wing Stairwell Exit" },
    { from: "user_start", to: "west_corridor", desc: "West Wing Exit Path" },
    { from: "user_start", to: "south_gate", desc: "South Ground Boulevard" },

    // Direct path to North (Hazardous in central fire)
    { from: "central_foyer", to: "north_perimeter", desc: "Direct North Avenue (High Risk in Fire)" },

    // Outer Perimeter detours (Safe from central building fires)
    { from: "east_corridor", to: "east_perimeter", desc: "East Exterior Walkway" },
    { from: "west_corridor", to: "west_perimeter", desc: "West Garden Bypass" },
    { from: "east_perimeter", to: "northeast_hub", desc: "Outer Perimeter East Lane" },
    { from: "west_perimeter", to: "northwest_hub", desc: "Outer Perimeter West Lane" },
    { from: "north_perimeter", to: "northeast_hub", desc: "North Ring Road East" },
    { from: "north_perimeter", to: "northwest_hub", desc: "North Ring Road West" },

    // Final Legs to Shelters
    { from: "northeast_hub", to: "shelter_alpha", desc: "Access Gate to Assembly Alpha" },
    { from: "northwest_hub", to: "shelter_beta", desc: "Access Gate to Shelter Beta" },
    { from: "south_gate", to: "shelter_gamma", desc: "South Medical Access Road" }
  ];

  return { nodes, edges };
}

// Haversine distance calculator in meters
function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Distance from point to line segment (Exact geometric projection)
function getDistanceToSegment(pLat, pLng, aLat, aLng, bLat, bLng) {
  const segLat = bLat - aLat;
  const segLng = (bLng - aLng) * Math.cos(aLat * Math.PI / 180);
  const lenSq = segLat * segLat + segLng * segLng;
  if (lenSq === 0) return getDistanceMeters(pLat, pLng, aLat, aLng);

  const pVecLat = pLat - aLat;
  const pVecLng = (pLng - aLng) * Math.cos(aLat * Math.PI / 180);
  let t = (pVecLat * segLat + pVecLng * segLng) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const cLat = aLat + t * (bLat - aLat);
  const cLng = aLng + t * (bLng - aLng);
  return getDistanceMeters(pLat, pLng, cLat, cLng);
}

// Find closest point and distance on segment
function getClosestPointOnSegment(pLat, pLng, aLat, aLng, bLat, bLng) {
  const segLat = bLat - aLat;
  const segLng = (bLng - aLng) * Math.cos(aLat * Math.PI / 180);
  const lenSq = segLat * segLat + segLng * segLng;
  if (lenSq === 0) return { lat: aLat, lng: aLng, dist: getDistanceMeters(pLat, pLng, aLat, aLng) };

  const pVecLat = pLat - aLat;
  const pVecLng = (pLng - aLng) * Math.cos(aLat * Math.PI / 180);
  let t = (pVecLat * segLat + pVecLng * segLng) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const cLat = aLat + t * (bLat - aLat);
  const cLng = aLng + t * (bLng - aLng);
  return { lat: cLat, lng: cLng, dist: getDistanceMeters(pLat, pLng, cLat, cLng) };
}

// --- DYNAMIC DIJKSTRA HAZARD-AWARE PATHFINDING -----------------------------
function computeDynamicEvacuationRoute(network, hazardEpicenters, blockedPoints) {
  const { nodes, edges } = network;
  
  // Step 1: Evaluate Edge Safety & Weights
  const evaluatedEdges = edges.map(edge => {
    const nodeA = nodes[edge.from];
    const nodeB = nodes[edge.to];
    const dist = getDistanceMeters(nodeA.coords[0], nodeA.coords[1], nodeB.coords[0], nodeB.coords[1]);

    let isCompromised = false;
    let hazardPenalty = 1.0;
    let failureReason = "";

    // Check against active hazard zones
    for (const h of hazardEpicenters) {
      const dToHazard = getDistanceToSegment(
        h.lat, h.lng,
        nodeA.coords[0], nodeA.coords[1],
        nodeB.coords[0], nodeB.coords[1]
      );
      if (dToHazard < h.radius) {
        isCompromised = true;
        failureReason = `Hazard Danger: ${h.name} within ${Math.round(dToHazard)}m`;
        break;
      }
    }

    // Check against user-reported blockages (direct edge match or within 55m)
    for (const b of blockedPoints) {
      if (b.edgeFrom && b.edgeTo) {
        if ((edge.from === b.edgeFrom && edge.to === b.edgeTo) ||
            (edge.from === b.edgeTo && edge.to === b.edgeFrom)) {
          isCompromised = true;
          failureReason = "Reported Pathway Obstacle / Debris";
          break;
        }
      }
      const dToBlock = getDistanceToSegment(
        b.lat, b.lng,
        nodeA.coords[0], nodeA.coords[1],
        nodeB.coords[0], nodeB.coords[1]
      );
      if (dToBlock < 75) {
        isCompromised = true;
        failureReason = `Reported Road Obstacle (${Math.round(dToBlock)}m)`;
        break;
      }
    }

    return {
      ...edge,
      distance: dist,
      isCompromised: isCompromised,
      failureReason: failureReason,
      // If compromised, pathfinding weight is effectively infinite
      weight: isCompromised ? 9999999 : dist * hazardPenalty
    };
  });

  // Candidate destination shelters
  const candidateShelters = ["shelter_alpha", "shelter_beta", "shelter_gamma"];
  
  // Dijkstra shortest path from user_start
  function runDijkstra(allowCompromised = false) {
    const dist = {};
    const prev = {};
    const unvisited = new Set(Object.keys(nodes));

    for (const n of unvisited) {
      dist[n] = Infinity;
      prev[n] = null;
    }
    dist["user_start"] = 0;

    while (unvisited.size > 0) {
      // Find unvisited node with lowest distance
      let current = null;
      let minD = Infinity;
      for (const n of unvisited) {
        if (dist[n] < minD) {
          minD = dist[n];
          current = n;
        }
      }

      if (current === null || minD === Infinity) break;
      unvisited.delete(current);

      // Check all neighbors
      for (const edge of evaluatedEdges) {
        let neighbor = null;
        if (edge.from === current) neighbor = edge.to;
        else if (edge.to === current) neighbor = edge.from;

        if (neighbor && unvisited.has(neighbor)) {
          if (!allowCompromised && edge.isCompromised) {
            continue; // Skip dangerous road
          }
          const alt = dist[current] + edge.distance;
          if (alt < dist[neighbor]) {
            dist[neighbor] = alt;
            prev[neighbor] = { node: current, edge: edge };
          }
        }
      }
    }

    // Pick best accessible shelter
    let bestShelter = null;
    let bestDist = Infinity;
    for (const s of candidateShelters) {
      if (dist[s] < bestDist) {
        bestDist = dist[s];
        bestShelter = s;
      }
    }

    if (!bestShelter || bestDist === Infinity) return null;

    // Reconstruct path
    const pathNodes = [];
    const pathEdges = [];
    let curr = bestShelter;
    while (curr) {
      pathNodes.unshift(curr);
      if (prev[curr]) {
        pathEdges.unshift(prev[curr].edge);
        curr = prev[curr].node;
      } else {
        break;
      }
    }

    return {
      destinationId: bestShelter,
      destinationNode: nodes[bestShelter],
      pathNodes: pathNodes,
      pathEdges: pathEdges,
      totalDistance: Math.round(bestDist)
    };
  }

  // 1. Safe Route (Hazard-free)
  const safeResult = runDijkstra(false);

  // 2. Naive/Compromised Route (for demonstration contrast to show why normal route was rejected)
  const naiveResult = runDijkstra(true);

  return {
    safeRoute: safeResult,
    naiveRoute: naiveResult,
    evaluatedEdges: evaluatedEdges
  };
}

// --- AUDIO & VOICE SYNTHESIS ENGINES ---------------------------------------
// Emergency siren oscillator generated purely in browser (Zero external files needed)
function playEmergencyTone(type = "alert") {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === 'suspended') audioContext.resume();

    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.connect(gain);
    gain.connect(audioContext.destination);

    if (type === "siren") {
      // Sweeping emergency siren
      const now = audioContext.currentTime;
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.exponentialRampToValueAtTime(950, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(650, now + 0.7);
      
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.7);
      osc.start(now);
      osc.stop(now + 0.7);
    } else {
      // High-priority alert chime
      const now = audioContext.currentTime;
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1760, now + 0.12);
      
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  } catch (e) {
    console.warn("Audio Context init suppressed:", e);
  }
}

// Spoken Voice Guidance via Web Speech API
function speakEmergencyDirective(text) {
  if (!voiceEnabled || !('speechSynthesis' in window)) return;
  
  try {
    window.speechSynthesis.cancel(); // Stop prior audio
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05; // clear urgent pace
    utterance.pitch = 1.0;
    
    // Select English voice if available
    const voices = window.speechSynthesis.getVoices();
    const engVoice = voices.find(v => v.lang.includes('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Female')));
    if (engVoice) utterance.voice = engVoice;

    const voiceBtn = document.getElementById("btnVoiceToggle");
    utterance.onstart = () => {
      if (voiceBtn) voiceBtn.classList.add("speaking");
    };
    utterance.onend = () => {
      if (voiceBtn) voiceBtn.classList.remove("speaking");
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn("Speech synthesis unavailable:", err);
  }
}

// --- RENDER EMERGENCY MAP SCENARIOS ----------------------------------------
function renderEmergencyScene() {
  // Clear dynamic layers
  layerEmergencyRoutes.clearLayers();
  layerHazards.clearLayers();
  layerShelters.clearLayers();
  layerResources.clearLayers();

  const cLat = CAMPUS_CENTER.lat;
  const cLng = CAMPUS_CENTER.lng;
  const network = createRoadNetwork(cLat, cLng);

  // Define Active Hazards based on selected Scenario
  let activeHazards = [];
  let alertMessage = "";
  let voiceAnnouncement = "";

  if (activeScenario === "fire") {
    // Epicenter in Central Building Corridor
    const fireLat = cLat + 0.0004;
    const fireLng = cLng;
    activeHazards.push({
      id: "hazard_fire_1",
      name: "Severe Fire Outbreak & Smoke Plume",
      lat: fireLat,
      lng: fireLng,
      radius: 32 // 32m radius (blocks central hallway, leaves side wings clear)
    });

    alertMessage = "CRITICAL ALERT: Structure Fire in Central Block! Main corridor blocked. Rerouting via Outer Perimeter.";
    voiceAnnouncement = "Attention! Fire emergency detected in Central Block. Central corridor is blocked. Follow highlighted green route along Outer Perimeter to Assembly Ground Alpha.";
    
    // Fire Hazard Visuals
    const fireCircle = L.circle([fireLat, fireLng], {
      radius: 32,
      color: "#ef4444",
      weight: 2,
      fillColor: "#ef4444",
      fillOpacity: 0.35
    }).addTo(layerHazards);

    const fireSmoke = L.circle([fireLat, fireLng], {
      radius: 50,
      color: "#f97316",
      weight: 1,
      dashArray: "4, 6",
      fillColor: "#f97316",
      fillOpacity: 0.15
    }).addTo(layerHazards);

    const fireIcon = L.divIcon({
      className: "hazard-pulse-marker",
      html: "<span style='filter:drop-shadow(0 0 6px rgba(239,68,68,0.8));'>🔥</span>",
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
    L.marker([fireLat, fireLng], { icon: fireIcon })
      .bindPopup("<b>🔥 ACTIVE FIRE HAZARD</b><br/>High heat & smoke inhalation zone.<br/><b>STATUS: IMPASSABLE</b>")
      .addTo(layerHazards);

  } else if (activeScenario === "flood") {
    // Southern low-lying water course (blocks South Avenue)
    const floodLat = cLat - 0.00055;
    const floodLng = cLng;
    activeHazards.push({
      id: "hazard_flood_1",
      name: "Flash Inundation & Rising Water",
      lat: floodLat,
      lng: floodLng,
      radius: 38
    });

    alertMessage = "FLOOD WARNING: South Avenue submerged under 1.2m water! Rerouting to Elevated Shelter Beta.";
    voiceAnnouncement = "Flash flood warning! South corridor is waterlogged and impassable. Evacuate immediately via North Ridge to Relief Shelter Beta.";

    // Flood Hazard Visuals
    L.circle([floodLat, floodLng], {
      radius: 38,
      color: "#0284c7",
      weight: 2,
      fillColor: "#38bdf8",
      fillOpacity: 0.4
    }).addTo(layerHazards);

    const floodIcon = L.divIcon({
      className: "hazard-pulse-marker",
      html: "<span style='filter:drop-shadow(0 0 6px rgba(2,132,199,0.8));'>🌊</span>",
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
    L.marker([floodLat, floodLng], { icon: floodIcon })
      .bindPopup("<b>🌊 FLASH FLOOD HAZARD</b><br/>Water depth: 1.2m.<br/><b>STATUS: IMPASSABLE</b>")
      .addTo(layerHazards);

  } else if (activeScenario === "quake") {
    // Structural debris blocking Main East Parkway
    const quakeLat = cLat + 0.0004;
    const quakeLng = cLng + 0.0009;
    activeHazards.push({
      id: "hazard_quake_1",
      name: "Structural Collapse & Falling Rubble",
      lat: quakeLat,
      lng: quakeLng,
      radius: 35
    });

    alertMessage = "EARTHQUAKE ALERT: Building facade collapsed! Rerouting through Open-Sky Stadium.";
    voiceAnnouncement = "Earthquake emergency alert! Structural debris detected on East Walkway. Diverting route through open skies to Assembly Area.";

    L.circle([quakeLat, quakeLng], {
      radius: 35,
      color: "#d97706",
      weight: 2,
      fillColor: "#f59e0b",
      fillOpacity: 0.35
    }).addTo(layerHazards);

    const quakeIcon = L.divIcon({
      className: "hazard-pulse-marker",
      html: "<span style='filter:drop-shadow(0 0 6px rgba(217,119,6,0.8));'>⚠️</span>",
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
    L.marker([quakeLat, quakeLng], { icon: quakeIcon })
      .bindPopup("<b>🏢 STRUCTURAL COLLAPSE</b><br/>Falling glass & concrete debris.<br/><b>STATUS: DANGER ZONE</b>")
      .addTo(layerHazards);

  } else {
    // Clear / Standby
    alertMessage = "STANDBY MODE: All campus corridors safe. Monitoring meteorological and fire sensors.";
    voiceAnnouncement = "System status normal. Evacuation routes are fully operational.";
  }

  // Add User-Reported Road Blockages to Hazards
  userBlockedPoints.forEach((b, idx) => {
    L.circle([b.lat, b.lng], {
      radius: 22,
      color: "#dc2626",
      weight: 2,
      fillColor: "#ef4444",
      fillOpacity: 0.55
    }).addTo(layerHazards);

    const barrierIcon = L.divIcon({
      className: "hazard-pulse-marker",
      html: "<span style='filter:drop-shadow(0 0 6px rgba(220,38,38,0.9)); font-size:22px;'>🚧</span>",
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    L.marker([b.lat, b.lng], { icon: barrierIcon })
      .bindPopup(`
        <div style="font-family:system-ui,-apple-system,sans-serif; text-align:center; min-width:180px; padding:3px;">
          <div style="font-size:12.5px; font-weight:700; color:#b91c1c; margin-bottom:3px;">
            🚧 Road Blockage #${idx + 1}
          </div>
          <div style="font-size:11px; color:#64748b; margin-bottom:8px;">
            Reported obstacle / debris
          </div>
          <button onclick="window.removeRoadBlock(${idx})" 
                  style="background:#10b981; color:#ffffff; border:none; border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer; width:100%; box-shadow:0 2px 4px rgba(0,0,0,0.15);">
            ✅ Clear Blockage & Restore Path
          </button>
        </div>
      `)
      .addTo(layerHazards);
  });

  // Render Shelters & Assembly Grounds
  Object.values(network.nodes).filter(n => n.type === "shelter").forEach(s => {
    const shelterIcon = L.divIcon({
      className: "shelter-marker-icon",
      html: `<div style="background:rgba(16,185,129,0.92); color:#fff; border:1.5px solid rgba(255,255,255,0.9); border-radius:9999px; padding:3px 9px; font-size:10.5px; font-weight:600; white-space:nowrap; width:max-content; display:inline-flex; align-items:center; gap:4px; box-shadow:0 2px 8px rgba(15,23,42,0.16); transform:translate(-50%,-50%);">
               🛡️ <span>${s.name.split('(')[0].trim()}</span>
             </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    L.marker(s.coords, { icon: shelterIcon })
      .bindPopup(`
        <div style="font-family:sans-serif;">
          <h4 style="margin:0 0 6px 0; color:#047857;">${s.name}</h4>
          <p style="margin:0; font-size:12px; color:#334155;"><b>Status:</b> ${s.capacity}</p>
          <p style="margin:4px 0 0 0; font-size:11px; color:#64748b;">Medical kit, food supplies, emergency radio active.</p>
        </div>
      `)
      .addTo(layerShelters);

    // Assembly Zone Perimeter Highlight
    L.circle(s.coords, {
      radius: 35,
      color: "#10b981",
      weight: 2,
      dashArray: "3, 5",
      fillColor: "#10b981",
      fillOpacity: 0.15
    }).addTo(layerShelters);
  });

  // Render Additional Campus Safety Equipment (Extinguishers, Hydrants)
  const d = 0.0004;
  const equipment = [
    { name: "Fire Hydrant #1", coords: [cLat + d, cLng + d * 0.8], type: "hydrant", icon: "🧯" },
    { name: "First Aid & AED Post", coords: [cLat - d * 0.3, cLng - d], type: "medical", icon: "🏥" },
    { name: "Emergency SOS Tower", coords: [cLat + d * 0.8, cLng - d * 0.5], type: "sos", icon: "📡" }
  ];
  equipment.forEach(item => {
    const eqIcon = L.divIcon({
      className: "resource-icon",
      html: `<div style="font-size:18px; filter:drop-shadow(0 1px 3px rgba(0,0,0,0.3));">${item.icon}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    L.marker(item.coords, { icon: eqIcon })
      .bindPopup(`<b>${item.name}</b><br/>Emergency Campus Resource`)
      .addTo(layerResources);
  });

  // Render Citizen / User Start Location Marker
  const citizenIcon = L.divIcon({
    className: "user-radar-marker",
    html: `<div class="radar-ring"></div><div class="radar-dot"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
  
  if (userMarker) {
    userMarker.remove();
  }
  const isUserPimpleGurav = Math.abs(cLat - 18.5871) < 0.02 && Math.abs(cLng - 73.8130) < 0.02;
  const isUserI2IT = Math.abs(cLat - 18.58495) < 0.005 && Math.abs(cLng - 73.7377) < 0.005;
  const locTitle = isUserPimpleGurav ? "Kavita Residency, Pimple Gurav" : (isUserI2IT ? "I²IT Hinjawadi Campus" : "Live Citizen Location");
  userMarker = L.marker([cLat, cLng], { icon: citizenIcon })
    .bindPopup(`<b>📍 YOU ARE HERE</b><br/>${locTitle}<br/><i>Follow green route to evacuate safely.</i>`)
    .addTo(map);

  // RUN DYNAMIC ROUTING ALGORITHM
  const routingResult = computeDynamicEvacuationRoute(network, activeHazards, userBlockedPoints);
  
  // Render Routes
  if (routingResult.safeRoute) {
    const safePathCoords = routingResult.safeRoute.pathNodes.map(nid => network.nodes[nid].coords);
    evacuationPathPoints = safePathCoords;

    // Glowing Green Safe Route Line
    const safePolyline = L.polyline(safePathCoords, {
      color: "#10b981",
      weight: 7,
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
      className: "safe-evac-polyline"
    }).addTo(layerEmergencyRoutes);

    // Direct Click on Safe Route to Block it
    safePolyline.on("click", (e) => {
      L.DomEvent.stopPropagation(e);
      if (pendingToolAction === 'block-road') {
        handleBlockPointClick(e.latlng.lat, e.latlng.lng);
        return;
      }
      
      const popupHtml = `
        <div style="font-family:system-ui,-apple-system,sans-serif; text-align:center; min-width:180px; padding:3px;">
          <div style="font-size:12px; font-weight:700; color:#0f172a; margin-bottom:3px;">
            ⚠️ Active Evacuation Corridor
          </div>
          <div style="font-size:11px; color:#64748b; margin-bottom:8px;">
            Simulate hazard / fallen obstacle on this path?
          </div>
          <button onclick="window.blockRouteDirect(${e.latlng.lat}, ${e.latlng.lng})" 
                  style="background:#dc2626; color:#ffffff; border:none; border-radius:6px; padding:6px 12px; font-weight:700; font-size:11px; cursor:pointer; width:100%; box-shadow:0 2px 6px rgba(220,38,38,0.3); display:inline-flex; align-items:center; justify-content:center; gap:6px;">
            🚧 Block Path & Detour
          </button>
        </div>
      `;
      L.popup()
        .setLatLng(e.latlng)
        .setContent(popupHtml)
        .openOn(map);
    });

    // Directional Arrow Decorator along safe route
    if (L.polylineDecorator) {
      const arrowDecorator = L.polylineDecorator(safePolyline, {
        patterns: [{
          offset: 15,
          repeat: 35,
          symbol: L.Symbol.arrowHead({
            pixelSize: 11,
            polygon: false,
            pathOptions: { stroke: true, color: "#ffffff", weight: 3, opacity: 0.95, interactive: false }
          })
        }]
      }).addTo(layerEmergencyRoutes);

      arrowDecorator.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        if (pendingToolAction === 'block-road') {
          handleBlockPointClick(e.latlng.lat, e.latlng.lng);
        } else {
          safePolyline.fire("click", e);
        }
      });
    }

    // Render Compromised/Naive Route in Red Dashed (Shows examiner the obstacle avoidance!)
    if (routingResult.naiveRoute && (activeHazards.length > 0 || userBlockedPoints.length > 0)) {
      const naiveCoords = routingResult.naiveRoute.pathNodes.map(nid => network.nodes[nid].coords);
      // Only render if different or passing through hazard
      const isActuallyBlocked = routingResult.evaluatedEdges.some(e => 
        e.isCompromised && routingResult.naiveRoute.pathEdges.some(pe => pe.from === e.from && pe.to === e.to)
      );

      if (isActuallyBlocked) {
        const naivePolyline = L.polyline(naiveCoords, {
          color: "#ef4444",
          weight: 4,
          opacity: 0.7,
          dashArray: "6, 8"
        }).addTo(layerEmergencyRoutes);
        naivePolyline.bindPopup("<b>⚠️ COMPROMISED PASSAGEWAY</b><br/>Hazard detected or road blocked. Route rejected by AI engine.");
      }
    }

    // Evacuation path exists - restore normal drill controls
    isTrappedState = false;

    const simBtn = document.getElementById("btnPlaySim");
    if (simBtn) {
      simBtn.style.background = "";
      simBtn.classList.remove("pulse-sos-btn");
      simBtn.classList.toggle("is-running", isSimulating);
      simBtn.innerHTML = `<i class="fa-solid ${isSimulating ? "fa-pause" : "fa-person-running"}"></i> <span id="simBtnText">${isSimulating ? "Pause Drill" : "Run Drill"}</span>`;
    }

    const trappedModal = document.getElementById("trappedModalOverlay");
    if (trappedModal) trappedModal.style.display = "none";

    // Update HUD with route metrics and turn-by-turn guidance
    updateEvacuationHud(routingResult.safeRoute, network, activeHazards);
  } else {
    // CRITICAL: ALL EVACUATION CORRIDORS COMPROMISED (TRAPPED STATE)
    isTrappedState = true;
    evacuationPathPoints = [];
    stopEvacuationSimulation();

    // 1. Safety Badge
    const safetyBadge = document.getElementById("routeSafetyBadge");
    if (safetyBadge) {
      safetyBadge.textContent = "🚨 NO SAFE EXIT • TRAPPED";
      safetyBadge.style.background = "#fee2e2";
      safetyBadge.style.color = "#dc2626";
    }

    // 2. Destination Title
    const destEl = document.getElementById("routeDestinationName");
    if (destEl) {
      destEl.innerHTML = `<span style="color:#dc2626; font-weight:800;">🛑 SHELTER IN PLACE (All Exits Impassable)</span>`;
    }

    // 3. Metrics
    const timeEl = document.getElementById("metricTime");
    if (timeEl) timeEl.textContent = "HALT";
    const distEl = document.getElementById("metricDistance");
    if (distEl) distEl.textContent = "0 m Safe";
    const avoidEl = document.getElementById("metricHazardsAvoided");
    if (avoidEl) avoidEl.textContent = "ALL PATHS IMPASSABLE";

    // 4. Action Button transforms to SOS Distress Trigger
    const simBtn = document.getElementById("btnPlaySim");
    if (simBtn) {
      simBtn.style.background = "#dc2626";
      simBtn.classList.add("pulse-sos-btn");
      simBtn.innerHTML = `<i class="fa-solid fa-tower-broadcast"></i> <span id="simBtnText">Broadcast SOS Distress</span>`;
    }

    // 5. Emergency Checklist Turn-by-Turn Guidance
    const listEl = document.getElementById("directionsList");
    if (listEl) {
      listEl.innerHTML = `
        <div class="direction-step active" style="border-color:#fca5a5; background:#fef2f2;">
          <span class="step-num" style="background:#ef4444; color:#fff;">1</span>
          <span class="step-text" style="color:#991b1b;"><b>DO NOT ATTEMPT MOVEMENT:</b> Corridors to all shelters are blocked by active hazards or fallen debris.</span>
        </div>
        <div class="direction-step" style="border-color:#fed7aa; background:#fff7ed;">
          <span class="step-num" style="background:#f97316; color:#fff;">2</span>
          <span class="step-text" style="color:#9a3412;"><b>FORTIFY POSITION:</b> Move to interior room away from exterior windows. Block doorway gaps with damp cloth.</span>
        </div>
        <div class="direction-step" style="border-color:#fecaca; background:#fff1f2;">
          <span class="step-num" style="background:#dc2626; color:#fff;">3</span>
          <span class="step-text" style="color:#9f1239;"><b>TRANSMIT SOS DISTRESS:</b> Tap Broadcast SOS to transmit GPS coordinates to NDRF and Campus Security.</span>
        </div>
        <div class="direction-step" style="border-color:#bfdbfe; background:#eff6ff;">
          <span class="step-num" style="background:#3b82f6; color:#fff;">4</span>
          <span class="step-text" style="color:#1e40af;"><b>SIGNAL FIRST RESPONDERS:</b> Wave bright cloth or use phone flashlight toward exterior window.</span>
        </div>
      `;
    }

    // 6. Voice and Sound Announcement
    voiceAnnouncement = "Critical Emergency! All evacuation pathways are compromised. Do not attempt to evacuate. Shelter in place immediately, seal the room, and transmit your SOS distress beacon.";
    alertMessage = "CRITICAL ALERT: All evacuation routes blocked! Shelter in Place protocol activated.";

    // 7. Auto-open Trapped Modal & Toast
    const trappedModal = document.getElementById("trappedModalOverlay");
    if (trappedModal) trappedModal.style.display = "flex";
    showMapToast("🚨 <b>CRITICAL WARNING:</b> All routes blocked! Shelter in Place protocol activated.", 7000);
  }

  // Update Status Pill, Alert Banner & Audio
  const banner = document.getElementById("emergencyAlertBanner");
  const bannerText = document.getElementById("emergencyBannerText");
  const badge = document.getElementById("emergencyStatusBadge");
  const badgeText = document.getElementById("emergencyStatusText");

  if (isTrappedState) {
    if (banner) {
      banner.style.display = "flex";
      banner.style.background = "#fee2e2";
      banner.style.border = "1px solid #ef4444";
    }
    if (bannerText) bannerText.innerHTML = `🚨 <b>CRITICAL:</b> All routes blocked! Shelter in place and broadcast SOS distress.`;
    if (badge) {
      badge.className = "status-pill alert-active";
      badge.style.background = "#fee2e2";
      badge.style.color = "#dc2626";
      badge.style.border = "1px solid #fca5a5";
    }
    if (badgeText) badgeText.textContent = "TRAPPED • NO SAFE EXIT";
    playEmergencyTone("siren");
    speakEmergencyDirective(voiceAnnouncement);
  } else if (activeScenario !== "clear" || userBlockedPoints.length > 0) {
    if (banner) {
      banner.style.display = "flex";
      banner.style.background = "";
      banner.style.border = "";
    }
    if (bannerText) bannerText.textContent = alertMessage;
    if (badge) {
      badge.className = "status-pill alert-active";
      badge.style.background = "";
      badge.style.color = "";
      badge.style.border = "";
    }
    if (badgeText) badgeText.textContent = activeScenario.toUpperCase() + " OUTBREAK";
    playEmergencyTone("alert");
    speakEmergencyDirective(voiceAnnouncement);
  } else {
    if (banner) banner.style.display = "none";
    if (badge) {
      badge.className = "status-pill standby";
      badge.style.background = "";
      badge.style.color = "";
      badge.style.border = "";
    }
    if (badgeText) badgeText.textContent = "MONITORING • STANDBY";
  }

  // Synchronize AI Chatbot link with live scenario and location
  updateChatbotLink();
}

// Update Chatbot links to pass active disaster scenario, trapped state, and location
function updateChatbotLink() {
  const btnChat = document.getElementById("btnNavChatbot");
  const btnTrappedChat = document.getElementById("btnTrappedChat");
  const btnWidgetPopout = document.getElementById("btnWidgetPopout");

  const isNearPimpleGurav = Math.abs(CAMPUS_CENTER.lat - PIMPLE_GURAV.lat) < 0.015 && Math.abs(CAMPUS_CENTER.lng - PIMPLE_GURAV.lng) < 0.015;
  const isNearI2IT = Math.abs(CAMPUS_CENTER.lat - I2IT_CAMPUS.lat) < 0.006 && Math.abs(CAMPUS_CENTER.lng - I2IT_CAMPUS.lng) < 0.006;

  let locText = "Kavita Residency, Pimple Gurav";
  if (isNearI2IT) locText = "I²IT Hinjawadi Campus";
  else if (!isNearPimpleGurav) locText = `Location (${CAMPUS_CENTER.lat.toFixed(4)}, ${CAMPUS_CENTER.lng.toFixed(4)})`;

  const scenarioTag = isTrappedState ? "trapped" : activeScenario;
  const chatUrl = `chat.html?from=map&scenario=${encodeURIComponent(scenarioTag)}&loc=${encodeURIComponent(locText)}&lat=${CAMPUS_CENTER.lat.toFixed(5)}&lng=${CAMPUS_CENTER.lng.toFixed(5)}`;

  if (btnChat) btnChat.href = chatUrl;
  if (btnTrappedChat) btnTrappedChat.href = chatUrl;
  if (btnWidgetPopout) btnWidgetPopout.href = chatUrl;

  // If floating widget is currently open, dynamically sync its badge and chips
  const widget = document.getElementById("rescueBuddyChatWidget");
  if (widget && widget.style.display === "flex") {
    setupWidgetScenarioContext(scenarioTag, locText, false);
  }
}

// --- UPDATE EVACUATION HUD UI ---------------------------------------------
function updateEvacuationHud(safeRoute, network, activeHazards) {
  const destNode = safeRoute.destinationNode;
  const dist = safeRoute.totalDistance; // in meters
  // Est walking speed in emergency: ~1.4 m/s (84 m/min)
  const walkingTimeMins = (dist / 84).toFixed(1);

  // Update Metrics
  const destEl = document.getElementById("routeDestinationName");
  if (destEl) destEl.textContent = destNode.name.split('(')[0];

  const distEl = document.getElementById("metricDistance");
  if (distEl) distEl.textContent = `${dist} m`;

  const timeEl = document.getElementById("metricTime");
  if (timeEl) timeEl.textContent = `${walkingTimeMins} min`;

  const avoidEl = document.getElementById("metricHazardsAvoided");
  if (avoidEl) avoidEl.textContent = `${activeHazards.length + userBlockedPoints.length}`;

  const safetyBadge = document.getElementById("routeSafetyBadge");
  if (safetyBadge) {
    safetyBadge.textContent = "100% Safe";
    safetyBadge.style.background = "";
    safetyBadge.style.color = "";
  }

  // Build Turn-by-Turn Guidance Cards
  const dirContainer = document.getElementById("directionsList");
  if (!dirContainer) return;
  dirContainer.innerHTML = "";

  const steps = [];
  steps.push({
    num: 1,
    text: `Start from <b>${network.nodes["user_start"].name}</b>. Head towards open exit.`,
    dist: "0 m"
  });

  safeRoute.pathEdges.forEach((edge, idx) => {
    const toNode = network.nodes[edge.to === safeRoute.pathNodes[idx] ? edge.from : edge.to];
    steps.push({
      num: idx + 2,
      text: `Follow <b>${edge.desc}</b> towards <b>${toNode.name.split('(')[0]}</b>.`,
      dist: `${Math.round(edge.distance)} m`
    });
  });

  steps.push({
    num: steps.length + 1,
    text: `🏁 Reach <b>${destNode.name}</b>. Check in with emergency disaster relief personnel.`,
    dist: "Arrival"
  });

  steps.forEach((st, idx) => {
    const div = document.createElement("div");
    div.className = `direction-step ${idx === 0 ? 'active' : ''}`;
    div.id = `step-card-${idx}`;
    div.innerHTML = `
      <span class="step-num">${st.num}</span>
      <div class="step-text">
        <div>${st.text}</div>
        <div class="step-dist"><i class="fa-solid fa-arrows-left-right"></i> ${st.dist}</div>
      </div>
    `;
    dirContainer.appendChild(div);
  });
}

// --- EVACUATION DRILL SIMULATION (RUNNING EVACUEE ANIMATION) ---------------
function startEvacuationSimulation() {
  if (isSimulating) {
    stopEvacuationSimulation();
    return;
  }

  if (!evacuationPathPoints || evacuationPathPoints.length < 2) {
    alert("No active evacuation route to simulate.");
    return;
  }

  isSimulating = true;
  currentSimStepIndex = 0;
  const playBtn = document.getElementById("btnPlaySim");
  const simText = document.getElementById("simBtnText");
  if (playBtn) {
    playBtn.style.background = "";
    playBtn.classList.add("is-running");
  }
  if (simText) simText.textContent = "Pause Drill";

  // Create or reset Evacuee runner marker
  if (evacueeSimMarker) evacueeSimMarker.remove();

  const runnerIcon = L.divIcon({
    className: "evacuee-runner-icon",
    html: `<i class="fa-solid fa-person-running"></i>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });

  evacueeSimMarker = L.marker(evacuationPathPoints[0], { icon: runnerIcon, zIndexOffset: 1000 }).addTo(map);

  // Interpolate along path
  let currentSegment = 0;
  let t = 0; // 0 to 1
  const stepRate = 0.05;

  playEmergencyTone("siren");

  simInterval = setInterval(() => {
    if (currentSegment >= evacuationPathPoints.length - 1) {
      // Reached safe destination!
      stopEvacuationSimulation();
      playEmergencyTone("alert");
      speakEmergencyDirective("Evacuation drill completed. Citizen successfully reached safe assembly zone.");
      alert("🎉 SUCCESS: Evacuation Drill Completed!\nCitizen safely reached the Assembly Ground avoiding all active disaster hazards.");
      return;
    }

    const pA = evacuationPathPoints[currentSegment];
    const pB = evacuationPathPoints[currentSegment + 1];

    t += stepRate;
    if (t >= 1) {
      t = 0;
      currentSegment++;
      // Highlight current turn-by-turn card
      document.querySelectorAll(".direction-step").forEach(el => el.classList.remove("active"));
      const nextCard = document.getElementById(`step-card-${currentSegment}`);
      if (nextCard) {
        nextCard.classList.add("active");
        nextCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    if (currentSegment < evacuationPathPoints.length - 1) {
      const lat = pA[0] + (pB[0] - pA[0]) * t;
      const lng = pA[1] + (pB[1] - pA[1]) * t;
      evacueeSimMarker.setLatLng([lat, lng]);
    }
  }, 100);
}

function stopEvacuationSimulation() {
  if (simInterval) clearInterval(simInterval);
  isSimulating = false;
  const playBtn = document.getElementById("btnPlaySim");
  const simText = document.getElementById("simBtnText");
  if (playBtn) {
    playBtn.style.background = "";
    playBtn.classList.remove("is-running");
  }
  if (simText) simText.textContent = "Run Drill";
}

function resetEvacuationSimulation() {
  stopEvacuationSimulation();
  if (evacueeSimMarker) evacueeSimMarker.remove();
  userBlockedPoints = [];
  renderEmergencyScene();
  showMapToast("🔄 Drill simulation & all road barriers reset.");
  document.querySelectorAll(".direction-step").forEach((el, idx) => {
    if (idx === 0) el.classList.add("active");
    else el.classList.remove("active");
  });
}

// Toast notification controller
let toastTimer = null;
function showMapToast(msg, duration = 3500) {
  const toast = document.getElementById("mapToastNotification");
  if (!toast) return;
  toast.innerHTML = msg;
  toast.style.display = "flex";
  toast.style.opacity = "1";
  if (toastTimer) clearTimeout(toastTimer);
  if (duration > 0) {
    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => { toast.style.display = "none"; }, 250);
    }, duration);
  }
}

function hideMapToast() {
  const toast = document.getElementById("mapToastNotification");
  if (!toast) return;
  toast.style.opacity = "0";
  setTimeout(() => { toast.style.display = "none"; }, 250);
}

// Dynamic Pathway Obstacle Placement Handler
function handleBlockPointClick(lat, lng) {
  const network = createRoadNetwork(CAMPUS_CENTER.lat, CAMPUS_CENTER.lng);
  let bestEdge = null;
  let minDistance = Infinity;
  let snappedCoords = { lat, lng };

  // Calculate nearest road edge in campus network
  for (const edge of network.edges) {
    const nodeA = network.nodes[edge.from];
    const nodeB = network.nodes[edge.to];
    if (!nodeA || !nodeB) continue;

    const closest = getClosestPointOnSegment(
      lat, lng,
      nodeA.coords[0], nodeA.coords[1],
      nodeB.coords[0], nodeB.coords[1]
    );

    if (closest.dist < minDistance) {
      minDistance = closest.dist;
      bestEdge = edge;
      snappedCoords = { lat: closest.lat, lng: closest.lng };
    }
  }

  // Snap directly to the road if clicked within 120m
  const blockPoint = {
    lat: (minDistance < 120) ? snappedCoords.lat : lat,
    lng: (minDistance < 120) ? snappedCoords.lng : lng,
    edgeFrom: (minDistance < 120 && bestEdge) ? bestEdge.from : null,
    edgeTo: (minDistance < 120 && bestEdge) ? bestEdge.to : null
  };

  userBlockedPoints.push(blockPoint);

  // Play audio alert
  playEmergencyTone("alert");

  // Deactivate tool action if it was active
  if (pendingToolAction === 'block-road') {
    pendingToolAction = null;
    const btn = document.getElementById("btnBlockRoadTool");
    if (btn) {
      btn.classList.remove("active");
      btn.innerHTML = '<i class="fa-solid fa-road-barrier"></i> Click Road to Block';
      btn.style.background = '';
    }
    document.body.classList.remove("cursor-block-tool");
  }

  // Close open popups
  map.closePopup();

  // Re-render
  renderEmergencyScene();

  showMapToast("🚧 <b>Pathway Blocked!</b> AI recalculating safe detour...", 3500);
}

// Global direct hook for popup click
window.blockRouteDirect = function(lat, lng) {
  map.closePopup();
  handleBlockPointClick(lat, lng);
};

// Global hook to clear user-added blockage
window.removeRoadBlock = function(idx) {
  userBlockedPoints.splice(idx, 1);
  map.closePopup();
  renderEmergencyScene();
  showMapToast("✅ Road barrier cleared. Route re-evaluated.", 2500);
};

// --- USER GEOLOCATION & CENTER SYNC ---------------------------------------
const PIMPLE_GURAV = { 
  lat: 18.5871, 
  lng: 73.8130, 
  name: "📍 Kavita Residency, Pimple Gurav" 
};

const I2IT_CAMPUS = { 
  lat: 18.5849503, 
  lng: 73.7377211, 
  name: "🎓 I²IT Campus, Hinjawadi" 
};

function updateMapCenter(lat, lng, label) {
  CAMPUS_CENTER = { lat: lat, lng: lng };
  map.setView([lat, lng], CAMPUS_ZOOM);

  const isPimpleGurav = Math.abs(lat - PIMPLE_GURAV.lat) < 0.015 && Math.abs(lng - PIMPLE_GURAV.lng) < 0.015;
  const isI2IT = Math.abs(lat - I2IT_CAMPUS.lat) < 0.005 && Math.abs(lng - I2IT_CAMPUS.lng) < 0.005;

  let displayLabel = label;
  if (!displayLabel) {
    if (isPimpleGurav) {
      displayLabel = "📍 Pimple Gurav (Kavita Res.)";
    } else if (isI2IT) {
      displayLabel = "🎓 I²IT Hinjawadi";
    } else {
      displayLabel = `📍 Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
    }
  }

  // Update top floating nav badge
  const navBadge = document.getElementById("currentLocationBadge");
  if (navBadge) {
    navBadge.innerHTML = displayLabel;
    navBadge.title = `Active GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }

  const indicator = document.getElementById("currentLocationText");
  if (indicator) {
    indicator.innerHTML = displayLabel;
  }

  renderEmergencyScene();
}

function snapToPimpleGurav(quiet = false) {
  localStorage.setItem('userLocation', JSON.stringify(PIMPLE_GURAV));
  updateMapCenter(PIMPLE_GURAV.lat, PIMPLE_GURAV.lng, "📍 Pimple Gurav (Kavita Res.)");
  if (!quiet) showMapToast("🏠 <b>Location Set:</b> Kavita Residency, Pimple Gurav", 3000);
}

function snapToI2IT(quiet = false) {
  localStorage.setItem('userLocation', JSON.stringify(I2IT_CAMPUS));
  updateMapCenter(I2IT_CAMPUS.lat, I2IT_CAMPUS.lng, "🎓 I²IT Hinjawadi");
  if (!quiet) showMapToast("🎓 <b>Location Set:</b> I²IT Hinjawadi Campus", 3000);
}

function requestDeviceLocation(isManual = false) {
  const gpsBtn = document.getElementById("btnLiveGps");
  if (gpsBtn) gpsBtn.classList.add("locating");
  showMapToast("📡 <b>Locating...</b> Fetching real-time device GPS coordinates.", 3000);

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (gpsBtn) gpsBtn.classList.remove("locating");
        const liveLat = pos.coords.latitude;
        const liveLng = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy || 10);
        console.log(`📍 Real-time GPS: lat=${liveLat}, lng=${liveLng}, accuracy=±${accuracy}m`);

        // Check proximity to known locations
        const isNearPimpleGurav = Math.abs(liveLat - PIMPLE_GURAV.lat) < 0.015 && Math.abs(liveLng - PIMPLE_GURAV.lng) < 0.015;
        const isNearI2IT = Math.abs(liveLat - I2IT_CAMPUS.lat) < 0.006 && Math.abs(liveLng - I2IT_CAMPUS.lng) < 0.006;

        let detectedLabel = `📍 Live GPS (±${accuracy}m)`;
        if (isNearPimpleGurav) {
          detectedLabel = "📍 Pimple Gurav (Kavita Res.)";
        } else if (isNearI2IT) {
          detectedLabel = "🎓 I²IT Campus, Hinjawadi";
        } else {
          // Reverse-geocode via OpenStreetMap Nominatim
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${liveLat}&lon=${liveLng}&zoom=17`, { headers: { 'User-Agent': 'ResQMap/1.0' } });
            if (res.ok) {
              const data = await res.json();
              if (data && data.address) {
                const sub = data.address.suburb || data.address.neighbourhood || data.address.residential || data.address.road || data.address.city;
                if (sub) detectedLabel = `📍 ${sub} (Live)`;
              }
            }
          } catch (e) {
            console.warn("Reverse geocode failed:", e);
          }
        }

        localStorage.setItem('userLocation', JSON.stringify({ lat: liveLat, lng: liveLng, name: detectedLabel }));
        updateMapCenter(liveLat, liveLng, detectedLabel);
        showMapToast(`✅ <b>Real-Time GPS Active:</b> ${detectedLabel}`, 3500);
      },
      (err) => {
        if (gpsBtn) gpsBtn.classList.remove("locating");
        console.warn("Real-time GPS lookup error:", err);
        // Fallback: If live device lookup is denied/fails, use Pimple Gurav (Kavita Residency)
        snapToPimpleGurav(true);
        if (isManual) {
          showMapToast("⚠️ Browser GPS permission denied. Centered on Kavita Residency, Pimple Gurav.", 4000);
        } else {
          showMapToast("📍 Centered on Kavita Residency, Pimple Gurav. Tap 'Live GPS' to allow browser location.", 4000);
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  } else {
    if (gpsBtn) gpsBtn.classList.remove("locating");
    snapToPimpleGurav(true);
  }
}

function getUserLocation() {
  const urlParams = new URLSearchParams(window.location.search);
  const lat = urlParams.get('lat');
  const lng = urlParams.get('lng');
  const loc = urlParams.get('loc'); // 'pimple-gurav' | 'i2it'
  const scenarioParam = urlParams.get('scenario');

  if (scenarioParam && ['fire', 'flood', 'quake', 'clear'].includes(scenarioParam.toLowerCase())) {
    activeScenario = scenarioParam.toLowerCase();
    document.querySelectorAll(".scenario-btn, .pill-scenario").forEach(b => {
      b.classList.toggle("active", b.dataset.scenario === activeScenario);
    });
  }

  if (lat && lng) {
    updateMapCenter(parseFloat(lat), parseFloat(lng));
    return;
  }

  if (loc === 'i2it') {
    snapToI2IT();
    return;
  }

  if (loc === 'pimple-gurav') {
    snapToPimpleGurav();
    return;
  }

  // AUTOMATICALLY FETCH REAL-TIME LIVE GPS ON LOAD!
  requestDeviceLocation(false);
}

// Live Python Backend Connection Checker (MobileNetV2 ML Service)
async function checkAiBackendStatus() {
  const badge = document.getElementById("aiBackendBadge");
  try {
    const res = await fetch("http://127.0.0.1:5000/health", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (badge) {
        badge.style.display = "inline-flex";
        badge.innerHTML = `<span class="status-dot" style="background:#10b981;box-shadow:0 0 6px #10b981;"></span> AI MobileNetV2 Connected`;
        badge.title = `Flask :5000 Live | Model: ${data.model_loaded ? 'MobileNetV2 Loaded' : 'No'} | KB: ${data.csv_kb_size} items`;
      }
    }
  } catch (e) {
    if (badge) {
      badge.style.display = "inline-flex";
      badge.innerHTML = `<span class="status-dot" style="background:#f59e0b;"></span> AI Offline (Standalone)`;
    }
  }
}

// --- LEAFLET DRAW (FOR PLANNER & EDIT MODE) --------------------------------
const drawControl = (typeof L.Control !== 'undefined' && typeof L.Control.Draw !== 'undefined') ? new L.Control.Draw({
  edit: {
    featureGroup: layerDrawings,
    poly: { allowIntersection: false }
  },
  draw: {
    polygon: true,
    polyline: true,
    rectangle: false,
    circle: false,
    marker: true,
    circlemarker: false
  }
}) : null;

const drawCreatedEvent = (typeof L.Draw !== 'undefined' && L.Draw.Event && L.Draw.Event.CREATED) ? L.Draw.Event.CREATED : 'draw:created';
map.on(drawCreatedEvent, function(e) {
  const type = e.layerType;
  const layer = e.layer;
  const category = document.getElementById("categorySelect") ? document.getElementById("categorySelect").value : "fire";
  const defaultName = category.toUpperCase() + " Zone";
  const name = window.prompt("Enter name for safety feature:", defaultName) || defaultName;

  layer.bindPopup(`<b>${name}</b><br/>Category: ${category}`);
  layerDrawings.addLayer(layer);

  // Keep campusData synced for JSON export
  if (type === 'marker') {
    campusData.fireExtinguishers.push({ id: "fe-" + Date.now(), name, coords: [layer.getLatLng().lat, layer.getLatLng().lng] });
  } else if (type === 'polyline') {
    campusData.exitRoutes.push({ id: "ex-" + Date.now(), name, coords: layer.getLatLngs().map(p => [p.lat, p.lng]) });
  } else if (type === 'polygon') {
    campusData.safeAssemblyZones.push({ id: "as-" + Date.now(), name, area: layer.getLatLngs()[0].map(p => [p.lat, p.lng]) });
  }
});

// --- MOVABLE & DRAGGABLE INSTRUCTION CARD ---------------------------------
function makeCardMovable() {
  const card = document.getElementById("evacuationBottomCard");
  const handle = document.getElementById("sheetHandleBar");
  const drawer = document.getElementById("sheetDrawerContent");
  if (!card || !handle) return;

  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;
  let hasMoved = false;

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;

    const rect = card.getBoundingClientRect();
    
    // Switch from CSS bottom/translate to explicit pixel coordinates
    card.style.bottom = "auto";
    card.style.transform = "none";
    card.style.left = `${rect.left}px`;
    card.style.top = `${rect.top}px`;
    card.classList.add("is-dragging");

    isDragging = true;
    hasMoved = false;

    startX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? 0;
    startY = e.clientY ?? (e.touches && e.touches[0].clientY) ?? 0;
    initialLeft = rect.left;
    initialTop = rect.top;

    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerUp);
  }

  function onPointerMove(e) {
    if (!isDragging) return;

    const currentX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? 0;
    const currentY = e.clientY ?? (e.touches && e.touches[0].clientY) ?? 0;

    const deltaX = currentX - startX;
    const deltaY = currentY - startY;

    if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
      hasMoved = true;
    }

    // Keep card strictly within visible viewport bounds
    const cardWidth = card.offsetWidth;
    const cardHeight = card.offsetHeight;
    const maxLeft = window.innerWidth - cardWidth - 8;
    const maxTop = window.innerHeight - cardHeight - 8;

    const newLeft = Math.max(8, Math.min(maxLeft, initialLeft + deltaX));
    const newTop = Math.max(8, Math.min(maxTop, initialTop + deltaY));

    card.style.left = `${newLeft}px`;
    card.style.top = `${newTop}px`;
  }

  function onPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    card.classList.remove("is-dragging");

    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("pointercancel", onPointerUp);

    // If user tapped without dragging, toggle collapse/expand
    if (!hasMoved && drawer) {
      drawer.classList.toggle("collapsed");
    }
  }

  handle.addEventListener("pointerdown", onPointerDown);

  // Double click to snap back to default bottom center
  handle.addEventListener("dblclick", () => {
    card.style.left = "50%";
    card.style.top = "auto";
    card.style.bottom = "16px";
    card.style.transform = "translateX(-50%)";
  });
}

// --- INTERACTIVE EVENT LISTENERS & TOOLS ----------------------------------
document.addEventListener("DOMContentLoaded", () => {
  getUserLocation();
  checkAiBackendStatus();

  // Mode Switchers & Handlers (with safe guards)
  const btnEmergency = document.getElementById("btnModeEmergency");
  const btnDemo = document.getElementById("btnModeDemo");
  const btnEdit = document.getElementById("btnModeEdit");
  const topControls = document.getElementById("top-controls");
  const hudPanel = document.getElementById("emergencyHudPanel");

  if (btnEmergency) btnEmergency.addEventListener("click", () => setMode('emergency'));
  if (btnDemo) btnDemo.addEventListener("click", runGuidedExaminerDemo);
  if (btnEdit) btnEdit.addEventListener("click", () => setMode('edit'));

  // Location Switcher Buttons (Live GPS, Pimple Gurav, and I2IT Campus)
  const btnSnapI2IT = document.getElementById("btnSnapI2IT");
  if (btnSnapI2IT) btnSnapI2IT.addEventListener("click", () => snapToI2IT(false));

  const btnSnapPimpleGurav = document.getElementById("btnSnapPimpleGurav");
  if (btnSnapPimpleGurav) btnSnapPimpleGurav.addEventListener("click", () => snapToPimpleGurav(false));

  const btnLiveGps = document.getElementById("btnLiveGps");
  if (btnLiveGps) btnLiveGps.addEventListener("click", () => requestDeviceLocation(true));

  // Make Evacuation Instruction Card Movable (Draggable)
  makeCardMovable();

  // Minimal Legend Popover Toggle
  const btnToggleLegend = document.getElementById("btnToggleLegend");
  const legendPopover = document.getElementById("legendPopover");
  if (btnToggleLegend && legendPopover) {
    btnToggleLegend.addEventListener("click", (e) => {
      e.stopPropagation();
      legendPopover.style.display = (legendPopover.style.display === "block") ? "none" : "block";
    });
    document.addEventListener("click", (e) => {
      if (!btnToggleLegend.contains(e.target) && !legendPopover.contains(e.target)) {
        legendPopover.style.display = "none";
      }
    });
  }

  // Scenario Buttons (Supports both minimal pills and standard buttons)
  document.querySelectorAll(".pill-scenario, .scenario-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".pill-scenario, .scenario-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeScenario = btn.dataset.scenario;
      resetEvacuationSimulation();
      renderEmergencyScene();
    });
  });

  // Drill Simulation Buttons
  const btnPlaySim = document.getElementById("btnPlaySim");
  if (btnPlaySim) {
    btnPlaySim.addEventListener("click", () => {
      if (isTrappedState) {
        triggerSosDistress();
      } else {
        if (isSimulating) {
          stopEvacuationSimulation();
        } else {
          startEvacuationSimulation();
        }
      }
    });
  }
  const btnResetSim = document.getElementById("btnResetSim");
  if (btnResetSim) btnResetSim.addEventListener("click", resetEvacuationSimulation);

  // Voice Toggle Button
  const btnVoice = document.getElementById("btnVoiceToggle");
  const voiceText = document.getElementById("voiceBtnText");
  if (btnVoice) {
    btnVoice.addEventListener("click", () => {
      voiceEnabled = !voiceEnabled;
      if (voiceText) voiceText.textContent = voiceEnabled ? "Voice: ON" : "Voice: OFF";
      btnVoice.innerHTML = voiceEnabled 
        ? '<i class="fa-solid fa-volume-high"></i>' 
        : '<i class="fa-solid fa-volume-xmark" style="color:#ef4444;"></i>';
      if (!voiceEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    });
  }

  // Read Steps Aloud Button
  const btnSpeakSteps = document.getElementById("btnSpeakSteps");
  if (btnSpeakSteps) {
    btnSpeakSteps.addEventListener("click", () => {
      const steps = Array.from(document.querySelectorAll(".direction-step .step-text"))
        .map(el => el.innerText.replace(/[\n\r]+/g, ' ')).join('. Next, ');
      speakEmergencyDirective("Evacuation Instructions: " + steps);
    });
  }

  // HUD Collapse / Expand (Legacy guards)
  const btnCloseHud = document.getElementById("btnCloseHud");
  if (btnCloseHud && hudPanel) btnCloseHud.addEventListener("click", () => hudPanel.classList.add("collapsed"));
  const btnToggleHud = document.getElementById("btnToggleHud");
  if (btnToggleHud && hudPanel) btnToggleHud.addEventListener("click", () => hudPanel.classList.toggle("collapsed"));

  // Examiner Interactive Tools: Set Start Point
  const btnSetLocation = document.getElementById("btnSetLocationTool");
  if (btnSetLocation) {
    btnSetLocation.addEventListener("click", () => {
      pendingToolAction = (pendingToolAction === 'set-location') ? null : 'set-location';
      if (pendingToolAction === 'set-location') {
        btnSetLocation.classList.add("active");
        btnSetLocation.style.background = '#dbeafe';
        if (btnBlockRoad) {
          btnBlockRoad.classList.remove("active");
          btnBlockRoad.style.background = '';
          btnBlockRoad.innerHTML = '<i class="fa-solid fa-road-barrier"></i> Click Road to Block';
        }
        document.body.classList.remove("cursor-block-tool");
        showMapToast("📍 Click anywhere on the map to reposition citizen start pin.");
      } else {
        btnSetLocation.classList.remove("active");
        btnSetLocation.style.background = '';
        hideMapToast();
      }
    });
  }

  // Examiner Interactive Tools: Block Road
  const btnBlockRoad = document.getElementById("btnBlockRoadTool");
  if (btnBlockRoad) {
    btnBlockRoad.addEventListener("click", () => {
      pendingToolAction = (pendingToolAction === 'block-road') ? null : 'block-road';
      if (pendingToolAction === 'block-road') {
        btnBlockRoad.classList.add("active");
        btnBlockRoad.innerHTML = '<i class="fa-solid fa-crosshairs"></i> <b>Click Road to Block</b>';
        if (btnSetLocation) {
          btnSetLocation.classList.remove("active");
          btnSetLocation.style.background = '';
        }
        document.body.classList.add("cursor-block-tool");
        showMapToast("🚧 <b>Obstacle Tool Active:</b> Click on the green evacuation route or any road to block it!");
      } else {
        btnBlockRoad.classList.remove("active");
        btnBlockRoad.style.background = '';
        btnBlockRoad.innerHTML = '<i class="fa-solid fa-road-barrier"></i> Click Road to Block';
        document.body.classList.remove("cursor-block-tool");
        hideMapToast();
      }
    });
  }

  // Recalculate Route Button
  const btnRecalc = document.getElementById("btnRecalculateRoute");
  if (btnRecalc) {
    btnRecalc.addEventListener("click", () => {
      renderEmergencyScene();
    });
  }

  // Map Click Handler for Interactive Tools
  map.on("click", (e) => {
    if (pendingToolAction === 'set-location') {
      updateMapCenter(e.latlng.lat, e.latlng.lng);
      pendingToolAction = null;
      if (btnSetLocation) {
        btnSetLocation.classList.remove("active");
        btnSetLocation.style.background = '';
      }
      hideMapToast();
    } else if (pendingToolAction === 'block-road') {
      handleBlockPointClick(e.latlng.lat, e.latlng.lng);
    }
  });

  // Silence Siren Button (if present)
  const btnSilence = document.getElementById("btnSilenceAlert");
  if (btnSilence) {
    btnSilence.addEventListener("click", () => {
      if (audioContext && audioContext.state === 'running') {
        audioContext.suspend();
      }
      const banner = document.getElementById("emergencyAlertBanner");
      if (banner) banner.style.display = "none";
    });
  }

  // Centralized SOS Distress Trigger
  function triggerSosDistress() {
    playEmergencyTone("siren");
    const coordsEl = document.getElementById("sosCoordsText");
    if (coordsEl) coordsEl.textContent = `${CAMPUS_CENTER.lat.toFixed(6)}, ${CAMPUS_CENTER.lng.toFixed(6)}`;
    const timeEl = document.getElementById("sosTimeText");
    if (timeEl) timeEl.textContent = new Date().toLocaleTimeString();

    const guidanceEl = document.getElementById("sosModalGuidance");
    if (guidanceEl) {
      if (isTrappedState) {
        guidanceEl.innerHTML = `⚠️ <b>ALL EVACUATION PATHS BLOCKED:</b> Shelter in place immediately, seal enclosure, and wait for NDRF rescue team arrival at your GPS coordinates.`;
      } else {
        guidanceEl.innerHTML = `Follow the highlighted <b>green route</b> towards your safe shelter.`;
      }
    }

    const trappedModal = document.getElementById("trappedModalOverlay");
    if (trappedModal) trappedModal.style.display = "none";

    const sosModal = document.getElementById("sosModalOverlay");
    if (sosModal) sosModal.style.display = "flex";

    speakEmergencyDirective("Emergency distress beacon transmitted to National Disaster Response Force. Stay calm, assistance is dispatched to your GPS coordinates.");
  }

  // SOS Distress Button & Modal Listeners
  const sosModal = document.getElementById("sosModalOverlay");
  const btnSosFab = document.getElementById("btnSosFab");
  if (btnSosFab) {
    btnSosFab.addEventListener("click", triggerSosDistress);
  }

  const btnCloseSos = document.getElementById("btnCloseSosModal");
  if (btnCloseSos && sosModal) btnCloseSos.addEventListener("click", () => sosModal.style.display = "none");
  const btnDismissSos = document.getElementById("btnDismissSosModal");
  if (btnDismissSos && sosModal) btnDismissSos.addEventListener("click", () => sosModal.style.display = "none");

  // Trapped Modal Listeners
  const trappedModal = document.getElementById("trappedModalOverlay");
  const btnCloseTrapped = document.getElementById("btnCloseTrappedModal");
  if (btnCloseTrapped && trappedModal) {
    btnCloseTrapped.addEventListener("click", () => trappedModal.style.display = "none");
  }

  const btnTrappedSos = document.getElementById("btnTrappedTransmitSos");
  if (btnTrappedSos) {
    btnTrappedSos.addEventListener("click", triggerSosDistress);
  }

  const btnTrappedClear = document.getElementById("btnTrappedClearBlocks");
  if (btnTrappedClear) {
    btnTrappedClear.addEventListener("click", () => {
      resetEvacuationSimulation();
      if (trappedModal) trappedModal.style.display = "none";
    });
  }

  // Print Evacuation Briefing
  const btnPrint = document.getElementById("btnPrintReport");
  if (btnPrint) btnPrint.addEventListener("click", () => window.print());

  // Export JSON (for Planner mode)
  const exportBtn = document.getElementById("exportJsonBtn");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(campusData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "disaster-resilience-map.json";
      a.click();
    });
  }

  // Clear All (for Planner mode)
  const clearBtn = document.getElementById("clearAllBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (confirm("Clear all user-drawn annotations?")) {
        layerDrawings.clearLayers();
      }
    });
  }

  // Alert Timer Ticker
  let elapsedSeconds = 0;
  setInterval(() => {
    elapsedSeconds++;
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const secs = String(elapsedSeconds % 60).padStart(2, '0');
    const timerEl = document.getElementById("alertTimeCounter");
    if (timerEl) timerEl.textContent = `T+ ${mins}:${secs}`;
  }, 1000);

  // Initialize Floating Rescue Buddy AI Widget
  initRescueBuddyWidget();
});

// --- GUIDED EXAMINER DEMO WALKTHROUGH -------------------------------------
// Automatically demonstrates the dynamic hazard-awareness feature to Sir
function runGuidedExaminerDemo() {
  alert("🎬 EXAMINER DEMO MODE ACTIVATED\n\n1. Simulating Active Structure Fire.\n2. Observe dynamic detection: Central corridor is flagged as compromised (dashed red).\n3. AI computes optimal outer perimeter route (glowing green).\n4. Evacuee drill begins moving along the safe path!");
  
  // Switch to Fire scenario
  activeScenario = "fire";
  document.querySelectorAll(".pill-scenario, .scenario-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.scenario === "fire");
  });

  // Ensure bottom sheet details are expanded
  const drawer = document.getElementById("sheetDrawerContent");
  if (drawer) drawer.classList.remove("collapsed");

  renderEmergencyScene();

  // Smooth zoom to focus on route
  map.flyTo([CAMPUS_CENTER.lat + 0.0003, CAMPUS_CENTER.lng + 0.0003], 18, {
    duration: 1.5
  });

  // Start animated drill after smooth zoom
  setTimeout(() => {
    startEvacuationSimulation();
  }, 1800);
}

// ==========================================================================
// RESCUE BUDDY FLOATING AI CHAT WIDGET CONTROLLER
// In-page dynamic emergency assistant matching map glassmorphic theme
// ==========================================================================
let widgetSelectedFile = null;
let isWidgetSending = false;

function initRescueBuddyWidget() {
  const widget = document.getElementById("rescueBuddyChatWidget");
  if (!widget) return;

  const btnNavChat = document.getElementById("btnNavChatbot");
  const btnTrappedChat = document.getElementById("btnTrappedChat");
  const btnClose = document.getElementById("btnCloseChatWidget");
  const btnSend = document.getElementById("btnWidgetSend");
  const inputPrompt = document.getElementById("widgetInputPrompt");
  const btnAttach = document.getElementById("btnWidgetAttach");
  const fileInput = document.getElementById("widgetFileInput");
  const previewBox = document.getElementById("widgetAttachmentPreview");
  const previewImg = document.getElementById("widgetPreviewImg");
  const previewName = document.getElementById("widgetAttachmentName");
  const btnRemoveAttach = document.getElementById("btnRemoveAttachment");

  // Prevent full page navigation and open small floating popup window instead
  if (btnNavChat) {
    btnNavChat.addEventListener("click", (e) => {
      e.preventDefault();
      toggleRescueBuddyWidget();
    });
  }

  // Trapped modal "Ask Rescue Buddy AI" opens widget with trapped emergency context
  if (btnTrappedChat) {
    btnTrappedChat.addEventListener("click", (e) => {
      e.preventDefault();
      const trappedModal = document.getElementById("trappedModalOverlay");
      if (trappedModal) trappedModal.style.display = "none";
      openRescueBuddyWidget("trapped");
    });
  }

  // Close widget
  if (btnClose) {
    btnClose.addEventListener("click", () => {
      closeRescueBuddyWidget();
    });
  }

  // Attach damage photo (MobileNetV2 Damage Assessment)
  if (btnAttach && fileInput) {
    btnAttach.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        widgetSelectedFile = fileInput.files[0];
        const reader = new FileReader();
        reader.onload = (e) => {
          if (previewImg) previewImg.src = e.target.result;
          if (previewName) previewName.textContent = widgetSelectedFile.name;
          if (previewBox) previewBox.style.display = "flex";
        };
        reader.readAsDataURL(widgetSelectedFile);
      }
    });
  }

  // Remove attached photo
  if (btnRemoveAttach) {
    btnRemoveAttach.addEventListener("click", () => {
      widgetSelectedFile = null;
      if (fileInput) fileInput.value = "";
      if (previewBox) previewBox.style.display = "none";
    });
  }

  // Send message on Send Button Click
  if (btnSend) {
    btnSend.addEventListener("click", sendWidgetChatMessage);
  }

  // Send message on Enter key (Shift+Enter for newline)
  if (inputPrompt) {
    inputPrompt.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendWidgetChatMessage();
      }
    });
  }
}

function toggleRescueBuddyWidget() {
  const widget = document.getElementById("rescueBuddyChatWidget");
  if (!widget) return;
  if (widget.style.display === "none" || !widget.style.display) {
    openRescueBuddyWidget();
  } else {
    closeRescueBuddyWidget();
  }
}

function closeRescueBuddyWidget() {
  const widget = document.getElementById("rescueBuddyChatWidget");
  if (widget) widget.style.display = "none";
}

function openRescueBuddyWidget(forcedScenario = null) {
  const widget = document.getElementById("rescueBuddyChatWidget");
  if (!widget) return;

  const scenario = forcedScenario || (isTrappedState ? "trapped" : activeScenario);

  // Compute live location text
  const isNearPimpleGurav = Math.abs(CAMPUS_CENTER.lat - PIMPLE_GURAV.lat) < 0.015 && Math.abs(CAMPUS_CENTER.lng - PIMPLE_GURAV.lng) < 0.015;
  const isNearI2IT = Math.abs(CAMPUS_CENTER.lat - I2IT_CAMPUS.lat) < 0.006 && Math.abs(CAMPUS_CENTER.lng - I2IT_CAMPUS.lng) < 0.006;

  let locText = "Kavita Residency, Pimple Gurav";
  if (isNearI2IT) locText = "I²IT Hinjawadi Campus";
  else if (!isNearPimpleGurav) locText = `Location (${CAMPUS_CENTER.lat.toFixed(4)}, ${CAMPUS_CENTER.lng.toFixed(4)})`;

  // Update Popout Link (if user explicitly wants full page in new tab)
  const popoutBtn = document.getElementById("btnWidgetPopout");
  if (popoutBtn) {
    popoutBtn.href = `chat.html?from=map&scenario=${encodeURIComponent(scenario)}&loc=${encodeURIComponent(locText)}&lat=${CAMPUS_CENTER.lat.toFixed(5)}&lng=${CAMPUS_CENTER.lng.toFixed(5)}`;
  }

  // Setup dynamic scenario badge, prompt chips, and situational greeting
  setupWidgetScenarioContext(scenario, locText, true);

  // Display floating window
  widget.style.display = "flex";

  const inputPrompt = document.getElementById("widgetInputPrompt");
  if (inputPrompt) {
    inputPrompt.focus();
  }
  scrollWidgetMessagesToBottom();
}

function setupWidgetScenarioContext(scenario, locText, shouldPreFill = true) {
  const badgeEl = document.getElementById("widgetScenarioBadge");
  const badgeText = document.getElementById("widgetScenarioText");
  const pillsBar = document.getElementById("widgetPillsBar");
  const inputPrompt = document.getElementById("widgetInputPrompt");
  const chatMessages = document.getElementById("widgetChatMessages");

  if (badgeText && badgeEl) {
    if (scenario === "trapped") {
      badgeText.textContent = `🚨 All Routes Blocked • ${locText}`;
      badgeEl.style.background = "#fee2e2";
      badgeEl.style.color = "#991b1b";
    } else if (scenario === "fire") {
      badgeText.textContent = `🔥 Active Fire • ${locText}`;
      badgeEl.style.background = "#fee2e2";
      badgeEl.style.color = "#991b1b";
    } else if (scenario === "flood") {
      badgeText.textContent = `🌊 Flood Warning • ${locText}`;
      badgeEl.style.background = "#eff6ff";
      badgeEl.style.color = "#1d4ed8";
    } else if (scenario === "quake") {
      badgeText.textContent = `🏢 Earthquake Hazard • ${locText}`;
      badgeEl.style.background = "#fef3c7";
      badgeEl.style.color = "#92400e";
    } else {
      badgeText.textContent = `🟢 Safe & Clear • ${locText}`;
      badgeEl.style.background = "#ecfdf5";
      badgeEl.style.color = "#047857";
    }
  }

  let defaultPrompt = "";
  let greetingMsg = "";
  let promptChips = [];

  if (scenario === "trapped") {
    greetingMsg = `🚨 **RESCUE BUDDY CRITICAL DIRECTIVE (SHELTER IN PLACE)**:\nAll external evacuation corridors are blocked near ${locText}! Do NOT venture outside into hazard zones. Enclose yourself in an interior room, seal door gaps with damp cloth, and keep phone line open. How can I assist you right now?`;
    defaultPrompt = `All evacuation routes are blocked at ${locText}! What are the immediate shelter-in-place survival steps?`;
    promptChips = [
      { label: "🚪 Seal Gaps & Air Supply", prompt: `How do I properly seal doors and windows against smoke and rising water in ${locText}?` },
      { label: "📡 Signal Responders", prompt: `How can I signal NDRF rescue teams from a window or roof at ${locText}?` },
      { label: "🩹 First Aid While Trapped", prompt: `What should I do if someone is injured or suffering from smoke inhalation while we are trapped?` },
      { label: "🆘 Broadcast SOS", action: () => triggerSosDistress() }
    ];
  } else if (scenario === "fire") {
    greetingMsg = `🔥 **RESCUE BUDDY FIRE ADVISORY**:\nThermal and smoke hazards detected on your map near ${locText}! Follow the highlighted green egress path on your map toward the safe assembly ground. Never use elevators. How can I guide you?`;
    defaultPrompt = `What is the safest evacuation route and smoke protection protocol for ${locText}?`;
    promptChips = [
      { label: "💨 Smoke Inhalation Protocol", prompt: `How do I avoid inhaling toxic smoke and stay low while evacuating at ${locText}?` },
      { label: "🚪 Hot Door Testing", prompt: `What is the correct protocol for testing closed doors before opening them in a burning building?` },
      { label: "⚡ Cut Gas & Power", prompt: `Should I shut off the electricity mains and gas valve before evacuating from ${locText}?` },
      { label: "🧯 Fire Extinguisher Guide", prompt: `How do I properly use a PASS fire extinguisher on an electrical or grease fire?` }
    ];
  } else if (scenario === "flood") {
    greetingMsg = `🌊 **RESCUE BUDDY FLOOD ALERT**:\nWaterlogging and submerged access corridors reported near ${locText}! Avoid wading or driving through moving water. Move to higher ground immediately. How can I assist you?`;
    defaultPrompt = `What should I do if flash flood waters block my evacuation path near ${locText}?`;
    promptChips = [
      { label: "🌊 Moving Water Dangers", prompt: `Why is walking or driving in 15cm to 30cm of moving water so dangerous, and what should I do?` },
      { label: "⚡ Electrical Shock in Water", prompt: `How do I protect myself from electrical hazards in waterlogged buildings at ${locText}?` },
      { label: "🎒 Emergency Grab-Bag", prompt: `What essential survival items must be packed in a flood grab-bag right now?` },
      { label: "🏢 High Elevation Shelter", prompt: `Where is the nearest elevated assembly zone near ${locText}?` }
    ];
  } else if (scenario === "quake") {
    greetingMsg = `🏢 **RESCUE BUDDY EARTHQUAKE PROTOCOL**:\nSeismic tremors detected near ${locText}! Drop, Cover, and Hold On beneath sturdy furniture. Beware of falling glass, overhead debris, and aftershocks. How can I guide your egress?`;
    defaultPrompt = `How do I stay safe from aftershocks and falling debris during an earthquake near ${locText}?`;
    promptChips = [
      { label: "⚠️ Aftershock Survival", prompt: `What precautions should I take against secondary aftershocks near ${locText}?` },
      { label: "🩹 Crush Injury First Aid", prompt: `What is the emergency first aid procedure for crush injuries and bleeding?` },
      { label: "🪟 Gas Leak & Power Check", prompt: `How do I safely inspect for gas leaks and electrical damage after an earthquake?` },
      { label: "🛡️ Safe Open Grounds", prompt: `Where is the safest open ground free from high-voltage cables near ${locText}?` }
    ];
  } else {
    greetingMsg = `🟢 **RESCUE BUDDY AI**:\nConnected to live disaster resilience telemetry for ${locText}. All evacuation corridors are open. How can I assist you with safety planning or disaster preparedness?`;
    defaultPrompt = `What emergency supplies and precautions should I prepare for climate risks at ${locText}?`;
    promptChips = [
      { label: "🎒 Family Emergency Kit", prompt: `What essential items should be in my family disaster preparedness kit for ${locText}?` },
      { label: "🛡️ Safe Shelters Nearby", prompt: `Where are designated emergency relief shelters and assembly grounds near ${locText}?` },
      { label: "📞 Emergency Numbers", prompt: `What are the emergency helpline numbers for NDRF, Fire, Police, and Ambulance in Pune?` }
    ];
  }

  // Populate prompt pills
  if (pillsBar) {
    pillsBar.innerHTML = "";
    promptChips.forEach(chip => {
      const pillBtn = document.createElement("button");
      pillBtn.type = "button";
      pillBtn.className = "widget-prompt-pill";
      pillBtn.textContent = chip.label;
      pillBtn.addEventListener("click", () => {
        if (chip.action) {
          chip.action();
        } else if (chip.prompt) {
          if (inputPrompt) {
            inputPrompt.value = chip.prompt;
            sendWidgetChatMessage();
          }
        }
      });
      pillsBar.appendChild(pillBtn);
    });
  }

  // Pre-fill prompt textbox if empty or matching another default
  if (shouldPreFill && inputPrompt && (!inputPrompt.value || inputPrompt.value.startsWith("What") || inputPrompt.value.startsWith("All evacuation routes"))) {
    inputPrompt.value = defaultPrompt;
  }

  // Add initial bot greeting if widget message area is empty
  if (chatMessages && chatMessages.children.length === 0) {
    appendWidgetMessage("bot", greetingMsg);
  }
}

function appendWidgetMessage(role, text) {
  const chatMessages = document.getElementById("widgetChatMessages");
  if (!chatMessages) return;

  const msgDiv = document.createElement("div");
  msgDiv.className = `widget-msg ${role}`;

  const bubbleDiv = document.createElement("div");
  bubbleDiv.className = "widget-bubble";

  // Parse markdown bold, bullet points, and newlines
  let formatted = (text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")
    .replace(/• (.*?)(?=(\n|$))/g, "<div style='margin-left:8px;'>• $1</div>")
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");

  bubbleDiv.innerHTML = formatted;

  const timeDiv = document.createElement("div");
  timeDiv.className = "widget-msg-time";
  const now = new Date();
  timeDiv.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  msgDiv.appendChild(bubbleDiv);
  msgDiv.appendChild(timeDiv);

  chatMessages.appendChild(msgDiv);
  scrollWidgetMessagesToBottom();
}

function appendWidgetActionCard() {
  const chatMessages = document.getElementById("widgetChatMessages");
  if (!chatMessages) return;

  const ctaDiv = document.createElement("div");
  ctaDiv.className = "widget-msg bot";
  ctaDiv.innerHTML = `
    <div class="widget-bubble" style="background:#fef2f2; border:1px solid #fca5a5;">
      <div style="font-weight:700; color:#b91c1c; font-size:12px; margin-bottom:4px;">
        🚨 Interactive Evacuation Route Active
      </div>
      <div style="font-size:11.5px; color:#475569; margin-bottom:8px;">
        A hazard-free egress path to the nearest safe haven is plotted on your map.
      </div>
      <button id="btnWidgetStartDrill" style="display:inline-flex; align-items:center; gap:6px; background:#10b981; color:#fff; border:none; padding:6px 12px; border-radius:12px; font-weight:700; font-size:11.5px; cursor:pointer; box-shadow:0 2px 6px rgba(16,185,129,0.3);">
        <i class="fa-solid fa-person-running"></i> Simulate Evacuation Drill on Map
      </button>
    </div>
  `;

  chatMessages.appendChild(ctaDiv);

  const btnDrill = ctaDiv.querySelector("#btnWidgetStartDrill");
  if (btnDrill) {
    btnDrill.addEventListener("click", () => {
      startEvacuationSimulation();
      showMapToast("🏃 Evacuation drill simulation started on map!");
    });
  }

  scrollWidgetMessagesToBottom();
}

function scrollWidgetMessagesToBottom() {
  const chatMessages = document.getElementById("widgetChatMessages");
  if (chatMessages) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
}

async function sendWidgetChatMessage() {
  if (isWidgetSending) return;

  const inputPrompt = document.getElementById("widgetInputPrompt");
  const sendBtn = document.getElementById("btnWidgetSend");
  const typingIndicator = document.getElementById("widgetTypingIndicator");
  const previewBox = document.getElementById("widgetAttachmentPreview");
  const fileInput = document.getElementById("widgetFileInput");

  const query = inputPrompt ? inputPrompt.value.trim() : "";
  const file = widgetSelectedFile;

  if (!query && !file) return;

  isWidgetSending = true;
  if (sendBtn) sendBtn.disabled = true;

  // Append user message
  let userDisplay = query;
  if (file) {
    userDisplay = (query ? `${query}\n\n` : "") + `📷 Attached: ${file.name}`;
  }
  appendWidgetMessage("user", userDisplay);

  // Clear prompt input and attachment preview
  if (inputPrompt) inputPrompt.value = "";
  widgetSelectedFile = null;
  if (fileInput) fileInput.value = "";
  if (previewBox) previewBox.style.display = "none";

  if (typingIndicator) typingIndicator.style.display = "flex";
  scrollWidgetMessagesToBottom();

  const formData = new FormData();
  if (query) formData.append("query", query);
  if (file) formData.append("image", file);

  try {
    const res = await fetch("http://127.0.0.1:5000/smart_chat", {
      method: "POST",
      body: formData
    });

    const data = await res.json();
    if (typingIndicator) typingIndicator.style.display = "none";

    if (data.type === "image") {
      let botText = `📸 **AI Damage Assessment (MobileNetV2):**\n\n` +
        `• **Damage Impact:** ${data.impact}\n` +
        `• **Confidence:** ${(data.confidence * 100).toFixed(1)}%\n\n` +
        `📝 **Analysis:** ${data.ai_analysis}`;

      if (data.precautions && data.precautions.length) {
        botText += `\n\n🛡️ **Recommended Precautions:**\n` + data.precautions.slice(0, 4).map(p => `• ${p}`).join("\n");
      }
      appendWidgetMessage("bot", botText);

    } else if (data.type === "text") {
      let botText = data.answer || "No response generated.";
      appendWidgetMessage("bot", botText);

      // Offer dynamic interactive egress trigger if relevant
      const qLower = (query || "").toLowerCase();
      if ((qLower.includes("evacuat") || qLower.includes("route") || qLower.includes("fire") || qLower.includes("flood")) && !isTrappedState) {
        appendWidgetActionCard();
      }

    } else if (data.error) {
      appendWidgetMessage("bot", `❌ Error: ${data.error}`);
    } else {
      appendWidgetMessage("bot", "⚠️ Unexpected response from server.");
    }

  } catch (err) {
    console.error("Rescue Buddy chat error:", err);
    if (typingIndicator) typingIndicator.style.display = "none";
    appendWidgetMessage("bot", "⚠️ Could not reach AI service (http://127.0.0.1:5000). Please ensure Flask backend is running.");
  } finally {
    isWidgetSending = false;
    if (sendBtn) sendBtn.disabled = false;
    scrollWidgetMessagesToBottom();
  }
}
