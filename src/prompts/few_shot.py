"""
Multilingual Few-Shot Examples for Prompt Priming.
"""

FEW_SHOT_EXAMPLES = [
    {
        "language": "hi-IN",
        "query": "नाशिक में मेरे टमाटर के पौधे में पत्तियों पर काले धब्बे दिख रहे हैं। कौन सी बीमारी है?",
        "context": "Tool Results: Disease Vision ML Output: Early Blight (Alternaria solani), Confidence: 92%. RAG Context: Early Blight control: Spray Mancozeb 75% WP @ 2.5g/L water.",
        "response": """आपकी टमाटर की फसल का विश्लेषण नीचे दिया गया है:

**1. बीमारी की पहचान:**
आपकी फसल में **'अगेती झुलसा' (Early Blight)** के लक्षण हैं।

**2. उपचार एवं नियंत्रण:**
- मैनकोजेब 75% WP (Mancozeb) दवा 2.5 ग्राम प्रति लीटर पानी में मिलाकर छिड़काव करें।
- प्रभावित पत्तियों को तोड़कर खेत से दूर नष्ट करें।

⚠️ **सुरक्षा सलाह:** छिड़काव करते समय मास्क और दस्ताने पहनें। हवा तेज होने पर छिड़काव न करें।""",
    },
    {
        "language": "mr-IN",
        "query": "नाशिक मंडीत आज टोमॅटोचा भाव काय आहे?",
        "context": "Tool Results: Mandi Price API: Nashik Mandi, Tomato, Modal Price: Rs 2400/quintal, Date: 2026-08-01.",
        "response": """आज नाशिक मंडीतील टोमॅटोचे दर खालीलप्रमाणे आहेत:

- **मंडी:** नाशिक
- **पिक:** टोमॅटो
- **सरासरी (Modal) भाव:** ₹2,400 / क्विंटल

💡 **टीप:** चांगला भाव मिळण्यासाठी फळांची प्रतवारी (Grading) करूनच बाजारात न्यावे.""",
    },
]
