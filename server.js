import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "20mb" })); 

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

app.post("/detect", async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ error: "No image provided" });

    const prompt = `
        You are a professional AI dermatology system.
        
        INSTRUCTION:
        1. Examine the image. If it does NOT contain a human face or clear skin area, return ONLY: {"error": "no_face_detected"}.
        2. If skin is visible, analyze it and return a JSON object.
        3. Be precise with 'skin_type' and 'conditions'.
        
        JSON STRUCTURE:
        {
          "skin_type": "oily | dry | normal | combination | sensitive",
          "confidence": 0.0 to 1.0, 
          "conditions": {
              "acne_vulgaris": {"level": "none | mild | moderate | severe", "score": 0-100},
              "wrinkles": {"level": "none | fine_lines | moderate | deep", "score": 0-100},
              "pores": {"level": "none | visible | enlarged | clogged", "score": 0-100},
              "redness": {"level": "none | mild | moderate | severe", "score": 0-100},
              "blackheads": {"level": "none | few | many", "score": 0-100},
              "whiteheads": {"level": "none | few | many", "score": 0-100},
              "dark_spots": {"level": "none | mild | moderate | severe", "score": 0-100},
              "hyperpigmentation": {"level": "none | mild | moderate | severe", "score": 0-100},
              "eczema": {"level": "none | mild | moderate | severe", "score": 0-100},
              "rosacea": {"level": "none | mild | moderate | severe", "score": 0-100}
          }
        }
    `;

    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            // CHANGED: detail set to "auto" to allow high-res processing for better detection
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}`, detail: "auto" } },
          ],
        }],
      },
      { headers: { Authorization: `Bearer ${OPENAI_API_KEY}` } }
    );

    const aiResponse = JSON.parse(response.data.choices[0].message.content);

    // Check for the error trigger from the AI
    if (aiResponse.error === "no_face_detected") {
      return res.json({ success: false, error: "no_face_detected" });
    }

    // Expanded penalties to match your conditions list
    const penalties = {
      acne_vulgaris: { mild: 10, moderate: 20, severe: 35 },
      wrinkles: { fine_lines: 5, moderate: 15, deep: 25 },
      pores: { visible: 5, enlarged: 10, clogged: 15 },
      redness: { mild: 8, moderate: 15, severe: 25 },
      blackheads: { few: 5, many: 12 },
      whiteheads: { few: 5, many: 12 },
      dark_spots: { mild: 5, moderate: 10, severe: 20 },
      hyperpigmentation: { mild: 5, moderate: 10, severe: 20 },
      eczema: { mild: 15, moderate: 25, severe: 40 },
      rosacea: { mild: 10, moderate: 20, severe: 30 }
    };

    let healthScore = 100;
    const finalDetections = [];
    const conditions = aiResponse.conditions || {};

    for (const [key, data] of Object.entries(conditions)) {
      const level = data.level?.toLowerCase() || "none";
      if (level !== "none") {
        const penaltyVal = penalties[key]?.[level] || 0;
        healthScore -= penaltyVal;
        
        finalDetections.push({
          label: key.replace(/_/g, ' '),
          severity: level,
          impact: data.score || 0
        });
      }
    }

    let finalSeverity = "Healthy";
    if (healthScore <= 45) finalSeverity = "Severe";
    else if (healthScore <= 75) finalSeverity = "Moderate";
    else if (healthScore <= 90) finalSeverity = "Mild";

    res.json({
      success: true,
      health_percent: Math.max(5, healthScore),
      confidence: Math.round((aiResponse.confidence || 0.85) * 100),
      skin_type: aiResponse.skin_type || "Unknown",
      overall_severity: finalSeverity,
      detections: finalDetections 
    });

  } catch (error) {
    console.error("AI Error:", error.response?.data || error.message);
    res.status(500).json({ error: "Analysis failed" });
  }
});


const PORT = process.env.PORT || 5001;
app.listen(PORT, '0.0.0.0', () => console.log(`Server running on port ${PORT}`));