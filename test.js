import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "20mb" }));

app.post("/detect", async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ error: "No image provided" });

    // 🧪 Simulate delay (like real AI processing)
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 🧪 Fake AI response (randomized for testing)
    const fakeAIResponse = {
      skin_type: ["oily", "dry", "normal", "combination", "sensitive"][
        Math.floor(Math.random() * 5)
      ],
      confidence: Math.random() * (0.95 - 0.75) + 0.75,
      conditions: {
        acne_vulgaris: { level: "moderate", score: 65 },
      }
    };

    // Optional: simulate "no face detected" randomly (for testing UI)
    const randomFail = Math.random() < 0.1;
    if (randomFail) {
      return res.json({ success: false, error: "no_face_detected" });
    }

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

    for (const [key, data] of Object.entries(fakeAIResponse.conditions)) {
      const level = data.level?.toLowerCase() || "none";

      if (level !== "none") {
        const penaltyVal = penalties[key]?.[level] || 0;
        healthScore -= penaltyVal;

        finalDetections.push({
          label: key.replace(/_/g, " "),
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
      confidence: Math.round(fakeAIResponse.confidence * 100),
      skin_type: fakeAIResponse.skin_type,
      overall_severity: finalSeverity,
      detections: finalDetections
    });

  } catch (error) {
    console.error("Fake AI Error:", error.message);
    res.status(500).json({ error: "Analysis failed" });
  }
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});