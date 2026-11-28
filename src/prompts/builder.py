"""
Dynamic Prompt Builder and Context Injector.
"""

from typing import Dict, List, Optional
from src.prompts.few_shot import FEW_SHOT_EXAMPLES
from src.prompts.system_prompts import SYSTEM_PERSONA_PROMPT


class PromptBuilder:
    """
    Constructs prompt strings with injected farmer profile, RAG documents,
    tool execution results, and conversation history.
    """

    def __init__(self, system_persona: str = SYSTEM_PERSONA_PROMPT):
        self.system_persona = system_persona

    def build_system_prompt(
        self,
        farmer_profile: Optional[Dict] = None,
        language: str = "hi-IN",
    ) -> str:
        prompt_parts = [self.system_persona]

        prompt_parts.append(f"\nTARGET RESPONSE LANGUAGE: {language}")

        if farmer_profile:
            prompt_parts.append("\n<farmer_profile>")
            if "name" in farmer_profile:
                prompt_parts.append(f"- Farmer Name: {farmer_profile.get('name')}")
            if "farm_name" in farmer_profile:
                prompt_parts.append(f"- Farm Name: {farmer_profile.get('farm_name')}")
            if "geography" in farmer_profile:
                geo = farmer_profile["geography"]
                prompt_parts.append(
                    f"- Location: {geo.get('village', '') + ', ' if geo.get('village') else ''}{geo.get('district', '')}, {geo.get('state', '')}"
                )
            elif "district" in farmer_profile:
                prompt_parts.append(f"- Location: {farmer_profile.get('district', '')}, {farmer_profile.get('state', '')}")
            if "soil_type" in farmer_profile:
                prompt_parts.append(f"- Primary Soil Type: {farmer_profile.get('soil_type')}")
            if "irrigation_type" in farmer_profile:
                prompt_parts.append(f"- Irrigation System: {farmer_profile.get('irrigation_type')}")
            if "total_land_area" in farmer_profile and farmer_profile.get("total_land_area") is not None:
                prompt_parts.append(f"- Total Land Area: {farmer_profile.get('total_land_area')} {farmer_profile.get('land_unit', 'Acres')}")

            # Active Crops Section
            active_crops = farmer_profile.get("active_crops", [])
            if active_crops:
                prompt_parts.append("\n<active_crops>")
                for idx, c in enumerate(active_crops, 1):
                    c_name = c.get("crop_name") or c.get("name") or "Crop"
                    comm = c.get("commodity") or c_name
                    var = f" (Variety: {c.get('variety')})" if c.get("variety") else ""
                    area = f"{c.get('area') or c.get('area_acres')} {c.get('area_unit', 'Acres')}"
                    stage = c.get("current_stage") or c.get("stage") or "Vegetative"
                    sown = c.get("sowing_date") or "N/A"
                    harvest_exp = c.get("expected_harvest_date") or "Flexible"
                    soil_n = f"N:{c.get('nitrogen', 40)} P:{c.get('phosphorus', 20)} K:{c.get('potassium', 20)} pH:{c.get('ph', 6.5)} Moisture:{c.get('moisture', 30)}%"
                    prompt_parts.append(
                        f"  {idx}. {c_name}{var} - Commodity: {comm} | Plot Area: {area} | Season: {c.get('season', 'Rabi')} | "
                        f"Current Growth Stage: {stage} | Sown: {sown} | Expected Harvest: {harvest_exp} | Soil Nutrients: {soil_n}"
                    )
                prompt_parts.append("</active_crops>")
            else:
                prompt_parts.append("- Active Crops: None currently registered.")

            # Past Harvests Section
            harvested_crops = farmer_profile.get("harvested_crops", [])
            if harvested_crops:
                prompt_parts.append("\n<past_harvests_ledger>")
                for idx, h in enumerate(harvested_crops, 1):
                    h_name = h.get("crop_name") or h.get("name") or "Crop"
                    harvest_data = h.get("harvest") or {}
                    h_date = harvest_data.get("actual_harvest_date") or h.get("actual_harvest_date") or "N/A"
                    yield_q = harvest_data.get("yield_quintals", 0)
                    price_q = harvest_data.get("selling_price_per_quintal", 0)
                    revenue = harvest_data.get("total_revenue", 0)
                    prompt_parts.append(
                        f"  {idx}. {h_name} ({h.get('commodity')}) - Sown: {h.get('sowing_date')} | "
                        f"Harvested: {h_date} | Yield: {yield_q} Quintals | Price: ₹{price_q}/Quintal | Total Gross Revenue: ₹{revenue:,}"
                    )
                tot_rev = farmer_profile.get("total_harvest_revenue", 0)
                tot_yield = farmer_profile.get("total_harvest_yield_quintals", 0)
                prompt_parts.append(f"  Summary: Total Yield = {tot_yield} Quintals | Total Gross Revenue Realized = ₹{tot_rev:,} (Gross, expenses not deducted)")
                prompt_parts.append("</past_harvests_ledger>")

            # Recent Fertilizer Advisories
            advisories = farmer_profile.get("recent_fertilizer_advisories", [])
            if advisories:
                prompt_parts.append("\n<recent_fertilizer_advisories>")
                for a in advisories[:3]:
                    prompt_parts.append(f"  - Crop: {a.get('crop_name')} | Advice: {a.get('recommendation')}")
                prompt_parts.append("</recent_fertilizer_advisories>")

            # Recent Disease Scans
            scans = farmer_profile.get("recent_disease_scans", [])
            if scans:
                prompt_parts.append("\n<recent_disease_scans>")
                for s in scans[:3]:
                    prompt_parts.append(f"  - Detected: {s.get('disease_detected') or s.get('disease')} (Confidence: {int(float(s.get('confidence', 0.9))*100)}%)")
                prompt_parts.append("</recent_disease_scans>")

            prompt_parts.append("</farmer_profile>")
            prompt_parts.append(
                "\nCRITICAL DIRECTIVE: When the farmer asks about their crops, farm, land, growth stages, "
                "fertilizer recommendations received, past harvests, yields, or revenue, consult the verified records above. "
                "Provide accurate, factual answers based only on these records. Never invent or hallucinate crops, harvests, or yields."
            )

        return "\n".join(prompt_parts)

    def build_user_prompt(
        self,
        query: str,
        rag_chunks: Optional[List[Dict]] = None,
        tool_results: Optional[List[Dict]] = None,
        conversation_history: Optional[List[Dict]] = None,
    ) -> str:
        parts = []

        if conversation_history:
            parts.append("<conversation_history>")
            for turn in conversation_history:
                role = turn.get("role", "user")
                content = turn.get("content", "")
                parts.append(f"{role.upper()}: {content}")
            parts.append("</conversation_history>\n")

        if rag_chunks:
            parts.append("<rag_context>")
            for idx, chunk in enumerate(rag_chunks, 1):
                text = chunk.get("chunk_text") or chunk.get("content") or str(chunk)
                title = chunk.get("title", f"Doc {idx}")
                parts.append(f"[{idx}] {title}:\n{text}")
            parts.append("</rag_context>\n")

        if tool_results:
            parts.append("<tool_results>")
            for res in tool_results:
                name = res.get("tool_name", "tool")
                output = res.get("output") or res.get("data") or str(res)
                parts.append(f"Tool: {name}\nResult: {output}")
            parts.append("</tool_results>\n")

        parts.append(f"<user_query>\n{query}\n</user_query>")

        return "\n".join(parts)
