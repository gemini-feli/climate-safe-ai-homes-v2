"""Small CPU-friendly rule layer for local vision-model observations.

Image observations are *not* verified facts. Action-priority labels are
precautionary, not calibrated danger scores or structural inspections.
Do not use this module to certify buildings, routes or personal safety.
"""
from __future__ import annotations

import re

LIMIT_UNKNOWN = (
    "No obvious hazard does not mean the place is safe. "
    "A photo cannot rule out hazards outside the frame or hidden problems."
)


def is_garbled_observation(observation: str) -> bool:
    """Flag repeated object lists and hallucination loops from small vision models.

    This is *quality control*, not a computer vision safety detector.
    """
    if not isinstance(observation, str):
        return True
    text = " ".join(observation.lower().split())
    tokens = re.findall(r"[a-z]+(?:'[a-z]+)?", text)
    if not tokens:
        return True
    # Moondream sometimes outputs "fireman's boots" five times instead of
    # a meaningful sentence. Reject repeated 2-4 word phrases.
    for width, limit in ((2, 4), (3, 3), (4, 3)):
        if len(tokens) < width * limit:
            continue
        counts = {}
        for i in range(len(tokens) - width + 1):
            fragment = tuple(tokens[i:i + width])
            counts[fragment] = counts.get(fragment, 0) + 1
        if counts and max(counts.values()) >= limit:
            return True
    # Long comma-only noun enumerations are frequently garbled rather than
    # observations. Ordinary short lists are allowed.
    if text.count(',') >= 7 and not re.search(
        r"\b(?:shows?|contains?|burns?|burning|rising|standing|covering|"
        r"surrounded|collapsed|damaged|has|have|are|is|wearing)\b", text
    ):
        return True
    return False


# A vision model answering "No." has not described the photograph.
# Never turn a non-answer into a claim that the picture is hazard-free.
def is_usable_observation(observation: str) -> bool:
    """True only for a minimally descriptive vision result (not proof of accuracy)."""
    if not isinstance(observation, str):
        return False
    raw = " ".join(observation.split()).strip()
    normalized = re.sub(r"[^a-z0-9 ]", " ", raw.lower())
    normalized = " ".join(normalized.split())
    if len(normalized.split()) < 4 or is_garbled_observation(raw):
        return False
    if normalized in {
        "i don t know", "i cannot tell", "i cannot determine",
        "not enough information", "nothing to report",
        "unable to determine", "no obvious hazards", "no visible hazards",
    }:
        return False
    if re.match(
        r"^(?:(?:the|this) (?:image|photo|picture) (?:shows? |has )?)?"
        r"(?:no (?:obvious |visible |clear )?(?:hazards?|danger|issues?)"
        r"|nothing (?:unusual|dangerous|visible)|cannot determine|unable to tell)\b",
        normalized,
    ):
        return False
    if re.match(r"^(?:i |it )?(?:cannot|can t|unable to) (?:see|tell|determine|identify)\b", normalized):
        return False
    return True

GUIDANCE = {
    "wildfire": ("Wildfire or vegetation fire", "HIGH", [
        "If the fire is near you, move away from the threatened area by a known safe route and follow official evacuation instructions.",
        "Keep away from flames and smoke; do not drive into smoke or assume a road remains open.",
        "Call local emergency services from a safe place if lives or property are threatened.",
    ], "A still photo cannot establish wind, spread speed, or a safe road."),
    "landslide_debris": ("Possible landslide or flood debris", "HIGH", [
        "Stay away from unstable slopes, riverbanks and piles of mud, logs or rocks; further movement is possible.",
        "Do not cross debris, muddy water, or an active rescue-work area.",
        "If debris is moving or someone is trapped, alert local emergency services from a safe position.",
    ], "Visible debris does not prove the event was a landslide or that the ground is stable."),
    "river_surge": ("Potentially dangerous river or flood-affected crossing", "HIGH", [
        "Stay clear of swollen or turbulent water and unstable riverbanks; never enter the water to test its depth or current.",
        "Avoid any bridge or crossing that is damaged, overtopped, closed or threatened by flooding; follow official local restrictions.",
        "If people are trapped or the river threatens occupied areas, call local emergency services from a safe place.",
    ], "The photograph cannot verify flow speed, bridge integrity or whether the crossing is safe."),
    "response_scene": ("Emergency responders visible; active hazard unconfirmed", "CAUTION", [
        "Keep clear of emergency crews, equipment, and restricted areas; follow their instructions.",
        "If you can see or smell smoke or flames nearby, move away and contact emergency services from safety.",
        "Do not approach a damaged building or blocked road; ask local authorities about any restrictions.",
    ], "Responder clothing or equipment alone does not prove an active fire or determine scene safety."),
    "fire": ("Fire or smoke", "HIGH", [
        "Leave an affected building by a clear exit if you can do so safely; keep away from flames and smoke.",
        "Do not use elevators or return for belongings if there is a building fire.",
        "Call the fire service from a safe location; if trapped, describe your exact location to responders.",
    ], "A photo cannot determine air toxicity or verify an escape route."),
    "electrical": ("Potential electrical hazard", "HIGH", [
        "Keep away from fallen cables and wet or damaged electrical equipment; treat wires as energized.",
        "Do not touch cables, outlets or equipment in water.",
        "Contact the power utility or emergency services from a safe location.",
    ], "A photo cannot establish whether wires are live."),
    "structural": ("Severe structural damage or collapse", "HIGH", [
        "Move away from the damaged building, unstable walls, exposed reinforcement and falling debris.",
        "Do not enter or return to the structure until authorized qualified personnel assess it.",
        "If someone may be trapped or hurt, notify local emergency services and give the location; do not climb through rubble.",
    ], "A still image cannot determine structural stability or identify what caused the collapse."),
    "structural_cracks": ("Visible cracks or possible structural distress", "CAUTION", [
        "Avoid the cracked area if there is bulging, widening, tilting or falling material.",
        "Document the cracks only from a safe place; request a qualified structural-engineering assessment before repairs or re-entry if serious damage is suspected.",
        "Do not patch over new or widening cracks before the underlying cause is investigated.",
    ], "A photo cannot distinguish cosmetic cracks from structural failure."),
    "flood": ("Flooding near buildings or routes", "HIGH", [
        "Do not walk, drive or swim through floodwater, including submerged streets.",
        "Stay clear of flooded electrical equipment and power lines.",
        "If floodwater threatens you, move to higher safety only by a dry, known-safe route; if trapped, call emergency services.",
    ], "The image cannot establish water depth, current, contamination, or route safety."),
    "flood_fire": ("Flooding with possible simultaneous fire", "HIGH", [
        "Keep away from floodwater, damaged electrical connections, visible flames and smoke.",
        "Avoid affected buildings and routes; move to safety only using a verified dry exit, and follow emergency officials' instructions.",
        "If anyone is trapped or flames are threatening people, call local emergency services from a safe location.",
    ], "Even a second vision description cannot verify the cause, fire spread, electrical safety or evacuation routes."),
    "building_damage": ("Visible or reported building damage; severity unclear", "CAUTION", [
        "Keep away from loose material, unstable-looking masonry and any area where debris could fall.",
        "Do not assume the damage is only cosmetic or that the structure is safe; ask a qualified professional to inspect it.",
        "If walls are leaning, major cracks are widening or sections are falling, move away and contact local emergency services if anyone is threatened.",
    ], "A short caption or photograph cannot determine the cause, structural severity or safety of the building."),
    "surface_damage": ("Damaged or deteriorating wall finish", "CAUTION", [
        "Avoid handling loose or falling plaster and keep children away from damaged surfaces until inspected.",
        "Check for dampness, leaks, bulging, large cracks and nearby electrical fittings; ask a qualified professional to investigate persistent damage.",
        "Repair or repaint only after the cause is identified and any moisture or stability issues are resolved.",
    ], "Flaking or deteriorated wall finish does not establish moisture damage, disaster cause or structural integrity."),
    "indoor_flood": ("Water inside a home", "HIGH", [
        "If water is still rising or reaching electricity, move away from the affected area; do not touch wet outlets or appliances.",
        "Do not enter floodwater to rescue furniture or attempt electrical shutdown from a wet location.",
        "Once the water has stopped and professionals confirm it is safe, document damage and begin prompt drying or professional cleanup.",
    ], "The photo cannot determine whether water is still rising, electrically hazardous or contaminated."),
    "damp_wall": ("Damp wall or moisture damage", "CAUTION", [
        "Identify and stop the source of moisture, such as a roof leak, pipe leak or rainwater intrusion; get professional help when needed.",
        "Dry the area promptly once it is safe; inspect for persistent musty odor, mold or damaged plaster.",
        "If a wall is bulging, cracking, softening or near damaged wiring, keep away and ask a qualified professional to inspect it.",
    ], "A photo cannot identify the leak source, hidden mold, or structural condition."),
    "injury": ("Possible injury", "MEDICAL CHECK", [
        "Call emergency medical services if someone is unconscious, struggling to breathe or bleeding severely.",
        "Avoid moving someone with a suspected serious injury unless they are in immediate danger.",
        "Follow emergency-dispatch instructions and arrange medical assessment when needed.",
    ], "An image cannot assess severity, diagnosis or treatment needs."),
    "debris": ("Fallen debris or blocked route", "CAUTION", [
        "Keep away from hanging branches, unstable trees or debris piles.",
        "Do not pass a blocked exit or assume nearby roads are safe.",
        "Report the obstruction to the relevant local service if it threatens people.",
    ], "The photo cannot tell whether debris will shift or a route is open."),
    "slope_instability": ("Possible eroding or unstable slope", "CAUTION", [
        "Stay away from the edge and foot of the crumbling slope or cliff; loose soil or rocks may fall without warning.",
        "Avoid paths, roads, homes or riverbanks immediately below the unstable-looking area. Do not climb over fallen material.",
        "If rocks or soil are actively falling, the ground is moving, or someone is threatened, move away and contact local emergency services.",
    ], "A photo cannot confirm an active landslide, how stable the ground is, or which route is safe."),
    "dry_ground": ("Dry or cracked ground", "WATCH", [
        "Check official drought, water-supply and heat advisories for your location.",
        "Follow local water restrictions and protect a safe drinking-water supply.",
        "If heat is affecting you personally, rest in a cooler place and hydrate as appropriate.",
    ], "Dry cracked soil does not prove an active drought or heatwave."),
    "earthquake": ("User-reported earthquake shaking", "HIGH", [
        "While shaking is occurring, Drop, Cover and Hold On; protect your head and neck.",
        "After shaking stops, keep away from severely damaged structures and falling debris.",
        "Expect aftershocks and follow official local instructions; call for help if someone is trapped or badly injured.",
    ], "A photograph cannot prove that an earthquake is occurring or caused observed damage."),
}

RX = {
    "fire": r"\b(?:flames?|burning|on fire|blaze|smoke|smoky|wildfire|forest fire|(?:large|visible|active) fire|fire (?:raging|burning|spreading))\b",
    "responder": r"\b(?:firefighters?|firemen|fireman|fire crews?|fire brigade|fire trucks?|fire engines?|fire hoses?)\b",
    "vegetation": r"\b(?:forest|woodland|bush|brush|wildfire|trees|vegetation|wildland|grassland)\b",
    "landslide": r"\b(?:landslide|mudslide|rockslide|debris.flow|slope collapsed|sliding earth)\b",
    "river": r"\b(?:river|riverbank|torrent|stream|watercourse|muddy water|muddy floodwater|floodwaters?)\b",
    "river_surge": r"\b(?:raging|rushing|surging|churning|turbulent|swollen|violent|fast[ -]moving|strong current|rapidly flowing|whitewater|frothing|roaring)\b",
    "bridge": r"\b(?:bridges?|footbridges?|pedestrian crossings?|suspension bridges?)\b",
    "slope_scar": r"\b(?:slide scar|landslide scar|bare scar|bare earth scar|fresh bare (?:earth|soil)|exposed hillside|exposed earth (?:face|slope)|mass of (?:mud|soil|earth) (?:down|below)|downhill(?: flow| debris)?|mud path|sinkholes?)\b",
    "concrete_collapse": r"\b(?:concrete slabs?|floors? (?:caved|collapsed)|pancaked floors?|collapsed buildings?|exposed rebar|reinforced concrete|broken structural columns?|building in ruins)\b",
    "pile": r"\b(?:pile|piles|heap|heaps|jam|tangled|mass of|accumulation)\b",
    "loose_material": r"\b(?:logs?|timber|tree trunks?|uprooted trees?|boulders?|rocks?|soil|mud|debris|rubble)\b",
    "flood": r"\b(?:flood(?:ed|ing|waters?)?|inundated|submerged|standing water|water covering|water pouring|waterlogged|water entered|water on the floor|water on floor)\b",
    "building": r"\b(?:houses?|homes?|buildings?|apartments?|rooms?|bedrooms?|kitchens?|living rooms?|furniture|sofas?|beds?)\b",
    "inside": r"\b(?:indoors?|inside|floor of the (?:room|house|home)|bedroom|living room|kitchen|sofa|couch|furniture)\b",
    "collapse": r"\b(?:collapsed|collapse|collapsing|rubble|concrete slabs?|pancake collapse|fallen bricks?|fallen floors?|exposed rebar|exposed reinforcement|fallen concrete|destroyed building|building reduced to debris)\b",
    "cracks": r"\b(?:cracked walls?|cracks? in (?:the )?(?:walls?|ceilings?|columns?)|broken columns?|leaning walls?|damaged roof|damaged foundations?)\b",
    "electric": r"\b(?:fallen power lines?|downed wires?|exposed (?:live )?wires?|electrical sparking|sparking cable|broken power poles?)\b",
    "damp": r"\b(?:damp|moisture|mold|mould|water stain|wet plaster|peeling paint|seepage|leaking wall|water damage to (?:a |the )?wall)\b",
    "injury": r"\b(?:injured person|injury|wound|bleeding|bloodied|unconscious|hurt person)\b",
    "debris": r"\b(?:fallen trees?|uprooted trees?|blocked (?:road|exit)|hanging branch|broken branches?)\b",
    "dry": (
        r"\b(?:dry[,]?\s*(?:and\s+)?cracked|cracked\s+(?:earth|soil|ground|land|mud)|"
        r"cracks?\s+(?:across|in|on)\s+(?:the\s+)?(?:dry\s+)?(?:ground|soil|earth|mud|land)|"
        r"(?:ground|soil|earth|mud|land)\s+(?:is\s+)?(?:dry\s+and\s+)?(?:deeply\s+)?cracked|"
        r"parched\s+(?:soil|land|ground)|dried[\s-]?up\s+(?:lake|riverbed)|"
        r"severely\s+dry\s+soil|dry\s+desert\s+floor)\b"
    ),
    # These require BOTH a slope/cliff and a visible-condition qualifier.
    # Just seeing a normal scenic hillside must not trigger a landslide alert.
    "slope": r"\b(?:slopes?|hillsides?|hill slopes?|cliffs?(?:\s+faces?)?|riverbanks?|embankments?|bluffs?)\b",
    "slope_warning": r"\b(?:crumbling|eroding|erosion|eroded|undercut|slumping|slumped|unstable|falling rocks?|loose rocks?|fresh rockfall|fresh soil slip|steep[ ,]+crumbling|exposed soil face)\b",
    "wall_surface": r"\b(?:peeling|flaking|flaked|blistering|spalling|spalled|crumbling plaster|deteriorating plaster|damaged plaster|peeling paint|plaster damage|stucco damage|wall finish|efflorescence|render damage|loose plaster|plaster flakes|paint flakes)\b",
    "building_damage": r"\b(?:damaged|deteriorated|broken|crumbling|partially damaged)\s+(?:[a-z-]+\s+){0,2}(?:buildings?|houses?|homes?|walls?|facades?|plaster|coating|surfaces?)\b|\b(?:buildings?|houses?|homes?|walls?|facades?)\s+(?:is|are|was|were|looks?|appears?)\s+(?:damaged|deteriorated|broken|crumbling)\b",
    "road": r"\b(?:roads?|streets?|highways?|vehicles?|cars?)\b",
}

NEGATION = re.compile(r"\b(?:no|not|without|none|absence of|no signs? of|does not show|cannot see|can't see|isn't|aren't)\b", re.I)


def _present(text: str, pattern: str) -> bool:
    for match in re.finditer(pattern, text, re.I):
        before = re.split(r"[.!?;\n]", text[max(0, match.start() - 65):match.start()])[-1]
        if NEGATION.search(before) and len(before.split()) <= 9:
            continue
        vicinity = text[max(0, match.start() - 9):match.end() + 9].lower()
        if re.search(r"\b(?:fireplace|fire extinguisher|fire hydrant|campfire)\b", vicinity):
            continue
        return True
    return False


def _reported_danger(question: str) -> str | None:
    q = " ".join((question or "").lower().split())
    if re.search(r"\b(?:what if|hypothetically|suppose|imagine|how (?:can|do) i prepare)\b", q):
        return None
    if re.search(r"\b(?:my (?:home|house|room) is on fire|there is a fire (?:here|near me)|fire is approaching|smoke is entering my)\b", q):
        return "fire"
    if re.search(r"\b(?:water is entering my|my (?:home|house) is flooding|water is rising inside|trapped by flood)\b", q):
        return "indoor_flood"
    if re.search(r"\b(?:someone is (?:severely )?(?:injured|bleeding)|person is unconscious)\b", q):
        return "injury"
    if re.search(r"\b(?:ground is shaking|earthquake is happening|shaking right now)\b", q):
        return "earthquake"
    return None


def _category(text: str, report: str | None) -> str:
    if report:
        return report
    seen = lambda key: _present(text, RX[key])
    if seen("fire") and seen("vegetation"):
        return "wildfire"
    # Confirmed in the API only after a targeted vision check when flooding
    # and fire are both claimed. Direct rule calls remain precautionary.
    if seen("fire") and seen("flood"):
        return "flood_fire"
    if seen("fire"):
        return "fire"
    if seen("electric"):
        return "electrical"
    # Terrain before generic "rubble": Moondream often calls eroded mud
    # "rubble". A bare hillslope with displaced earth is NOT a building collapse.
    if seen("landslide") or (
        seen("slope") and seen("pile") and seen("loose_material")
        and (seen("slope_scar") or seen("slope_warning"))
    ):
        return "landslide_debris"
    # A concrete building collapse outranks a stray mention of flood debris.
    if seen("concrete_collapse") or (seen("collapse") and seen("building")):
        return "structural"
    # Loose rubble by itself is not evidence of a failed building.
    if (seen("collapse") and not seen("slope") and re.search(
        r"\b(?:building|house|wall|roof|floor|concrete|brickwork|apartment)\b",
        text, re.I,
    )):
        return "structural"
    # Separate unstable cliff from confirmed downhill soil movement.
    if seen("slope") and seen("slope_warning"):
        return "slope_instability"
    # Water moving quickly around a FLOODED HOME is a flood affecting a
    # building, not merely a rapid river. Prioritize these observations before
    # generic river-current detection ("floodwater" also matches RX["river"]).
    # This is based on the model caption, never proof of actual conditions.
    if seen("flood") and seen("inside"):
        return "indoor_flood"
    flooded_building = bool(re.search(
        r"\b(?:flooded|inundated|submerged|waterlogged)\s+"
        r"(?:\w+\s+){0,3}(?:houses?|homes?|buildings?|apartments?)\b"
        r"|\b(?:houses?|homes?|buildings?|apartments?)\b.{0,90}"
        r"\b(?:surrounded by|engulfed by|inundated by|submerged in)\b"
        r"|\b(?:floodwater|floodwaters|water)\b.{0,70}"
        r"\b(?:surrounds?|engulfs?|enters?|reaches?)\s+(?:the\s+)?"
        r"(?:houses?|homes?|buildings?|apartments?)\b",
        text, re.I,
    ))
    if seen("flood") and flooded_building:
        return "flood"
    # A violent-looking river or crossing is a water hazard even without
    # a literal word "flood"; do not infer a flood from a calm river alone.
    if seen("river") and seen("river_surge"):
        return "river_surge"
    # A muddy urban river beneath a bridge plus *described* damage to
    # nearby infrastructure is a plausible dangerous crossing even when
    # a vision caption neglects words like "rushing" or "turbulent".
    # Do not raise an alert for a plain calm river or muddy water alone.
    river_bridge_damage = bool(re.search(
        r"\b(?:damaged|washed[- ]out|undercut|eroded|broken|partly collapsed)\s+"
        r"(?:[a-z-]+\s+){0,3}"
        r"(?:buildings?|houses?|homes?|bridges?|embankments?|riverbanks?|river banks?|roads?)\b",
        text, re.I,
    ))
    if (seen("river") and seen("bridge") and river_bridge_damage
            and re.search(r"\b(?:muddy|brown|flood(?:ed|ing|waters?)?|swollen|debris)\b", text, re.I)):
        return "river_surge"
    if (seen("river") or seen("flood")) and seen("pile") and seen("loose_material"):
        return "landslide_debris"
    if seen("flood") and seen("inside"):
        return "indoor_flood"
    if seen("flood"):
        return "flood"
    if seen("cracks"):
        return "structural_cracks"
    if seen("damp"):
        return "damp_wall"
    if seen("injury"):
        return "injury"
    if seen("debris") or (seen("pile") and seen("loose_material")):
        return "debris"
    if seen("dry"):
        return "dry_ground"
    if seen("responder"):
        return "response_scene"
    if seen("wall_surface"):
        return "surface_damage"
    # Generic damage alone must not imply a building collapse; it does
    # warrant a cautious inspection recommendation rather than "no hazard".
    if seen("building_damage"):
        return "building_damage"
    return "unidentified"


def needs_fire_flood_check(observation: str, question: str = "") -> bool:
    """One extra look at an image caption asserting both floodwater and flames.

    This cannot independently verify Qwen's response, but keeps a stray
    hallucinated background fire from overriding a clear flood observation.
    """
    if not is_usable_observation(observation) or _reported_danger(question):
        return False
    return _present(observation, RX["fire"]) and _present(observation, RX["flood"])


def needs_wall_check(observation: str, question: str = "") -> bool:
    """Resolve vague close-up building-damage descriptions into surface evidence."""
    if not is_usable_observation(observation) or _reported_danger(question):
        return False
    return (_category(observation, None) == "building_damage"
            and bool(re.search(r"\b(?:close[ -]?up|close view|wall|plaster|surface|texture)\b", observation, re.I)))


def needs_surface_check(observation: str, question: str = "") -> bool:
    """Request one extra terrain description only for ambiguous dry-ground scenes.

    An irrelevant caption like 'broken urns' should not be interpreted as
    reliable evidence that no hazard exists. Normal rooms and recognized
    floods, fires, or building collapses do not require this extra CPU work.
    """
    if not is_usable_observation(observation):
        return False
    if _reported_danger(question):
        return False
    if _category(observation, None) != "unidentified":
        return False
    scene_clue = re.search(
        r"\b(?:urns?|pottery|vases?|barren|desert|parched|dry|drought|"
        r"cracks?|cracked|mudflat|riverbed)\b",
        observation, re.I,
    )
    user_concern = re.search(
        r"\b(?:drought|dry\s+(?:ground|soil|earth)|cracked\s+(?:soil|earth|ground))\b",
        question, re.I,
    )
    return bool(scene_clue or user_concern)


def needs_scene_check(observation: str, question: str = "") -> bool:
    """One conditional second look at ambiguous debris scenes, never at a clear hazard."""
    if not is_usable_observation(observation) or _reported_danger(question):
        return False
    if _category(observation, None) != "debris":
        return False
    return bool(re.search(
        r"\b(?:pile|heaps?|logs?|timber|tree trunks?|rubble|debris)\b",
        observation, re.I,
    ))


def _brief(text: str) -> str:
    text = " ".join((text or "").split())
    if not text:
        return "No usable image observation returned."
    first = re.split(r"(?<=[.!?])\s+", text, maxsplit=1)[0]
    first = re.sub(r"^(?:the |this )?(?:photo|picture|image)\s+(?:shows|depicts|contains)\s+", "", first, flags=re.I)
    first = re.sub(r"^there (?:is|are)\s+", "", first, flags=re.I)
    first = re.sub(r"(?:,?\s*with )?no (?:visible |obvious )?hazards?\b", "", first, flags=re.I)
    parts = first.split()
    return (" ".join(parts[:26]).rstrip(".,:;") + ("…" if len(parts) > 26 else "."))


def _scene_actions(key: str, text: str) -> list[str]:
    """Replace broad checklists with actions tied to *observed* scene clues."""
    seen = lambda k: _present(text, RX[k])
    if key == "fire" and re.search(r"\b(?:road|street|outside|firefighter|fire truck|fire engine|rescue crew)\b", text, re.I):
        return [
            "Keep a safe distance from flames, smoke and firefighting operations; follow responders' instructions.",
            "Do not enter smoke or pass barricades to approach the scene; evacuate if local authorities direct you to.",
            "If people are endangered, contact local emergency services from a safe location.",
        ]
    if key == "structural":
        actions = list(GUIDANCE[key][2])
        if re.search(r"\b(?:rebar|reinforcement|concrete slabs?|rubble|collapsed floors?)\b", text, re.I):
            actions[0] = "Keep back from rubble and exposed steel/concrete; further collapse or falling debris is possible."
        return actions
    if key == "landslide_debris":
        if seen("slope") or seen("slope_scar"):
            return [
                "Move away from the exposed slope and its downhill debris path; further soil or rock movement is possible.",
                "Avoid buildings, roads and riverbanks in the slide path; do not cross loose earth or rubble.",
                "Report threats to occupied buildings or trapped people to local emergency services from a safe location.",
            ]
        if seen("river") or seen("flood"):
            return [
                "Stay clear of riverbanks, piled logs and muddy water; both water and debris may move suddenly.",
                "Do not climb onto floating debris or approach excavation or rescue machinery.",
                "If people are threatened or trapped, alert local emergency services from a safe place.",
            ]
    if key == "debris" and seen("pile"):
        return [
            "Keep clear of piled logs, rubble and heavy machinery; the material may shift suddenly.",
            "Check from a safe distance for rushing water, unstable slopes or blocked exits; do not enter a damaged area to inspect it.",
            "Tell local responders if the debris is threatening homes or trapping people.",
        ]
    if key == "flood":
        if seen("building"):
            return [
                "Do not walk through floodwater to reach affected homes; keep away from submerged power connections.",
                "If you are inside an affected home, use a safe dry exit to higher ground only when available; otherwise call for rescue.",
                "Return for damage checks only after authorities say it is safe; arrange electrical and structural inspections before use.",
            ]
        if seen("road"):
            return [
                "Do not walk or drive across the flooded road; water depth and road integrity cannot be judged here.",
                "Move away from water and downed electrical equipment; follow official closure and evacuation notices.",
                "Use only an independently verified open route; request rescue if trapped.",
            ]
    if key == "indoor_flood":
        return list(GUIDANCE[key][2])
    if key == "damp_wall" and seen("cracks"):
        return [
            "Keep away from a bulging or cracking wall and arrange urgent structural inspection if movement or falling plaster is occurring.",
            "Locate and stop the water source once safe, using a qualified plumber or building professional when needed.",
            "Dry affected materials after the leak is resolved; do not cover persistent moisture with paint.",
        ]
    return list(GUIDANCE[key][2])


def assess_image(observations: str, question: str = "") -> dict:
    """Return legacy UI keys and concise hazard-specific response text."""
    full = " ".join((observations or "").split())[:2400]
    reported = _reported_danger(question)
    if not is_usable_observation(full):
        # A user-reported active emergency can still receive safe guidance,
        # but must never be presented as verified visual evidence.
        if reported:
            title, priority, actions, limits = GUIDANCE[reported]
            answer = (
                f"USER-REPORTED EMERGENCY — {title.upper()}\n"
                f"Action priority: {priority} (not a verified photo rating).\n"
                "Visible: The vision model could not describe this image.\n"
                "What to do:\n"
                + "\n".join(f"{i}. {step}" for i, step in enumerate(actions, 1))
                + f"\nLimit: User report only. {limits}"
            )
            return {
                "answer": answer, "hazard_type": reported,
                "risk_level": "urgent_precautions" if priority == "HIGH" else "caution",
                "risk_label": f"{priority} — user-reported {title}",
                "observations": "No usable visual observation.",
                "actions": list(actions), "follow_up": None,
                "warning": "Image could not be analyzed; advice is based solely on the user's report.",
            }
        return {
            "answer": (
                "IMAGE ANALYSIS INCOMPLETE\n"
                "The vision model did not describe the picture, so no hazard "
                "classification is available. Please retry with a clear original "
                "photo or describe what is happening. If there is immediate "
                "danger, move to safety if possible and call local emergency services."
            ),
            "hazard_type": "analysis_unavailable", "risk_level": "unconfirmed",
            "risk_label": "Unable to assess image", "observations": "No usable visual observation.",
            "actions": ["Retry using the original photo or describe the situation."],
            "follow_up": "What hazard are you seeing or experiencing?",
            "warning": "The model returned no meaningful visual information.",
        }

    visible = _brief(full)
    key = _category(full, reported)
    if key == "unidentified":
        actions = ["If you suspect a specific hazard, describe it or request an in-person safety assessment."]
        return {
            "answer": "IMAGE SAFETY CHECK — NO OBVIOUS HAZARD\nRisk level: NOT DETERMINABLE from this photo.\n"
            f"Visible: {visible}\nNext step: {actions[0]}\nLimit: {LIMIT_UNKNOWN}",
            "hazard_type": key, "risk_level": "unconfirmed",
            "risk_label": "No obvious hazard; actual risk unknown", "observations": visible,
            "actions": actions, "follow_up": "What specifically concerns you about this scene?",
            "warning": LIMIT_UNKNOWN,
        }
    title, priority, _default, limits = GUIDANCE[key]
    if key == "landslide_debris":
        if _present(full, RX["slope"]):
            title = "Possible landslide or downhill soil movement"
        elif _present(full, RX["river"]) or _present(full, RX["flood"]):
            title = "River debris with possible flood or slope hazards"
    actions = _scene_actions(key, full)
    # Keep compatibility with older App.jsx, which treats risk_level as a category.
    legacy_level = "urgent_precautions" if priority == "HIGH" else "caution"
    label = "User reported active danger; not established from the image alone. " if reported else "Visual assessment is preliminary. "
    reported_quake = bool(re.search(r"\b(?:earthquake|aftershock|seismic shaking|tremor)\b", question, re.I))
    if key == "structural" and reported_quake:
        actions = list(actions) + [
            "If this followed a reported earthquake, expect aftershocks; Drop, Cover and Hold On if shaking resumes."
        ]
    answer = (
        f"IMAGE SAFETY CHECK — {title.upper()}\n"
        f"Risk level: {priority} (precautionary action priority; not an official rating).\n"
        f"Visible: {visible}\n"
        + ("User reported active danger.\n" if reported else "")
        + ("Cause: An earthquake is possible, but the photograph cannot establish the cause; other failures can look similar.\n" if key == "structural" else "")
        + "What to do:\n"
        + "\n".join(f"{i}. {step}" for i, step in enumerate(actions, 1))
        + f"\nLimit: {limits}"
    )
    return {
        "answer": answer, "hazard_type": key, "risk_level": legacy_level,
        "risk_label": f"{priority} — {title}", "observations": visible,
        "actions": actions, "follow_up": None, "warning": label + limits,
    }
