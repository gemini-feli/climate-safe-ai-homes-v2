"""Reviewed-source-oriented, fast household actions for narrow common cases.

This module returns situation-specific general guidance, NOT engineering design,
a property inspection, a leak diagnosis or a current disaster warning.
"""
import re

EPA_FLOOD = "US EPA — Flooded Home (https://www.epa.gov/emergencies-iaq/flooded-home)"
EPA_MOLD = "US EPA — Mold Course, Chapter 4 (https://www.epa.gov/mold/mold-course-chapter-4)"
CDC_FLOOD = "CDC — Floodwater Safety (https://www.cdc.gov/floods/safety/floodwater-after-a-disaster-or-emergency-safety.html)"
READY_EARTHQUAKE = "Ready.gov — Earthquake Safety (https://www.ready.gov/earthquakes)"
NIDM_CYCLONE = "NIDM — National Disaster Management Guidelines: Cyclones (https://nidm.gov.in/pdf/guidelines/cyclones.pdf)"


def _has(text: str, expression: str) -> bool:
    return re.search(expression, text, flags=re.I) is not None


def household_guidance(question: str):
    """Return (answer, source_labels), or None for normal weather/RAG routing."""
    q = " ".join(question.strip().split()).lower()
    earthquake = _has(q, r"\b(?:earthquake|earth tremor|seismic shaking|ground (?:is )?shaking|tremors?)\b")
    if earthquake:
        if _has(q, r"\b(?:strengthen|retrofit|reinforc|building design|masonry|columns?|foundation|construction|structural)\b"):
            return (
                "EARTHQUAKE — SAFER BUILDING PREPAREDNESS\n"
                "1. Have a qualified structural engineer assess the building, especially unreinforced masonry, damaged columns and weak connections.\n"
                "2. Ask about appropriate seismic-retrofit options for your building and applicable local codes; do not modify load-bearing walls or columns yourself.\n"
                "3. Secure tall furniture and heavy objects to prevent injury during shaking.\n"
                "Limit: I cannot determine your building's earthquake resistance without an on-site engineering assessment.",
                [READY_EARTHQUAKE],
            )
        if _has(q, r"\b(?:after|damaged|collapse|collapsed|cracks?|rubble|fallen)\b") and not _has(q, r"\b(?:during|while shaking)\b"):
            return (
                "AFTER AN EARTHQUAKE — CHECK SAFETY FIRST\n"
                "1. Expect aftershocks; Drop, Cover and Hold On again if shaking returns.\n"
                "2. Leave a damaged building once the shaking stops if a safe exit is available; stay away from walls and debris that could fall.\n"
                "3. Do not re-enter a seriously damaged building until qualified officials or engineers assess it.\n"
                "4. Contact emergency services for trapped or seriously injured people.\n"
                "Limit: Cracks, rubble or a photograph do not establish the cause or structural safety.",
                [READY_EARTHQUAKE],
            )
        return (
            "EARTHQUAKE — DURING SHAKING\n"
            "1. DROP to hands and knees; COVER your head and neck under a sturdy table or desk if nearby; HOLD ON until shaking stops.\n"
            "2. Stay inside if indoors while the ground is shaking. Stay away from windows, heavy furniture and objects that can fall. Do not run outside or use elevators during shaking.\n"
            "3. If outside, move to an open area away from buildings and power lines if you can do so safely; then stay there until shaking stops.\n"
            "4. Afterward, expect aftershocks. Avoid damaged structures; follow local authorities and contact emergency services if someone is trapped.\n"
            "Limit: This is general safety guidance, not a verified live earthquake alert.",
            [READY_EARTHQUAKE],
        )

    water = _has(q, r"\b(?:water|rainwater|wet|damp|moisture|mold|mould|seepage|leak(?:ing|s)?|soak(?:ed|ing)?|flood(?:ed|ing|waters?)?)\b")
    home = _has(q, r"\b(?:home|house|room|wall|walls|floor|floors|ceiling|roof|furniture|furnishings|sofa|couch|bed|mattress|carpet|plaster|paint|cabinet|basement|foundation|construction|doors?|windows?)\b")
    if water and home:
        if _has(q, r"\b(?:water (?:has |is )?(?:entered|entering|coming into|rising)|rainwater (?:has )?(?:entered|entering)|flood(?:ing)? (?:inside|in my house|in my home)|water reaching (?:outlets?|sockets?))\b"):
            return (
                "WATER ENTERING YOUR HOME — SAFETY FIRST\n"
                "1. If water is rising, threatening the structure, or reaching electrical equipment, move to a safe dry area or higher level without crossing floodwater. Call emergency services if trapped.\n"
                "2. Do not touch outlets, wet appliances or electrical switches while standing in water; shut off power only if safely accessible from a dry place.\n"
                "3. Do not risk your safety to rescue furniture. Follow evacuation instructions.\n"
                "4. After the danger ends and the home is declared safe, photograph damage, check insurance, and arrange safe cleanup and drying as soon as possible.\n"
                "Limit: I cannot determine water depth, structural stability or electrical safety remotely.",
                [CDC_FLOOD, EPA_FLOOD],
            )
        if _has(q, r"\b(?:furniture|sofa|couch|bed|mattress|carpet|cabinet|wood(?:en)? furnishings?|upholster)\b"):
            return (
                "WATER-DAMAGED FURNITURE — WHAT TO DO\n"
                "1. First ensure the area is safe from electrical hazards and contaminated floodwater. Do not handle items in active flooding.\n"
                "2. Photograph damage for insurance before moving belongings, if it is safe. Separate cleanable hard items from soaked porous materials.\n"
                "3. Dry salvageable items promptly, ideally within 24–48 hours; heavily contaminated or uncleanable mattresses, carpets and upholstery often require disposal.\n"
                "4. Get professional restoration advice for valuable wood or upholstered furniture, and inspect nearby walls and floors for trapped moisture.\n"
                "Limit: Salvageability depends on water contamination, material and time wet; this cannot be assessed from chat alone.",
                [EPA_FLOOD, EPA_MOLD],
            )
        if _has(q, r"\b(?:damp|walls?|plaster|peeling paint|musty|seepage|mold|mould|water stain|cracks?|foundation|ceiling|roof leak)\b"):
            return (
                "DAMP WALLS OR WATER SEEPAGE — HOME PROTECTION\n"
                "1. Find the source: check for leaks around roofs, plumbing, exterior openings, drainage and nearby ground levels; hire a suitable professional if the source is unclear.\n"
                "2. Stop the moisture source before repainting or patching. Dry affected areas promptly once electrical and structural safety are confirmed.\n"
                "3. Check plaster, drywall, timber, insulation and furniture for persistent dampness or mold; some soaked materials require removal by qualified restorers.\n"
                "4. If walls are bulging, deeply cracked, leaning or crumbling, keep away and seek a structural-engineering inspection before repair.\n"
                "Limit: A remote description cannot diagnose the source of dampness or establish load-bearing safety.",
                [EPA_FLOOD, EPA_MOLD],
            )
        if _has(q, r"\b(?:prevent|protect|prepare|proof|resistant|design|build|construction|renovate|materials?)\b"):
            return (
                "REDUCE RAIN AND FLOOD DAMAGE TO A HOME\n"
                "1. Review the site's documented flood and drainage risks; inspect roof drains, gutters, ground grading and water-entry points before rainy weather.\n"
                "2. Ask a qualified local building professional whether code-compliant elevation, flood-compatible materials, or flood openings apply to your building.\n"
                "3. Protect or relocate electrical equipment and vulnerable valuables above known local flood levels where feasible and professionally approved.\n"
                "4. Make an evacuation and emergency-supply plan; do not rely on temporary barriers to make a home safe in rising floods.\n"
                "Limit: These are considerations, not site-specific construction specifications.",
                [CDC_FLOOD, EPA_FLOOD],
            )

    if _has(q, r"\b(?:cyclones?|hurricanes?|strong winds?|high winds?|windstorm|storm resistant)\b") and _has(q, r"\b(?:roof|house|home|building|doors?|windows?|construction|rafters?|parapet|anchor)\b"):
        return (
            "HIGH-WIND HOME VULNERABILITIES\n"
            "1. Ask a qualified builder or structural engineer to check the continuous roof-to-wall-to-foundation load path, including roof ties and anchorages.\n"
            "2. Inspect roof-cover fastenings, doors, windows and unsupported parapets for defects before storm season.\n"
            "3. Have damaged components repaired to applicable local wind-design codes; do not drill, cut or alter rafters or other load-bearing members without an engineered detail.\n"
            "4. During severe winds, move to a suitable interior safe location and follow official local instructions.\n"
            "Limit: Material and connection adequacy require professional on-site evaluation.",
            [NIDM_CYCLONE],
        )
    return None
