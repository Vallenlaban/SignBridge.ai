import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  
  app.post("/api/summarize", async (req, res) => {
    try {
      const { transcript } = req.body || {};
      if (!transcript || typeof transcript !== "string" || transcript.trim().length < 30) {
        return res.status(400).json({
          error: { message: "Transcript is required and must be at least 30 characters long." }
        });
      }

      const apiKey = process.env.GROQ_API_KEY;
      const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

      if (!apiKey) {
        return res.status(500).json({
          error: { message: "GROQ_API_KEY is not configured on the server." }
        });
      }

      const prompt = `You are an educational AI assistant.
Read the following classroom transcript and generate a clear learning summary for students.
Return your answer in Markdown format using these sections exactly:
# Lesson Title
## Main Topics
## Key Concepts
## Important Vocabulary
## Important Notes
## Homework (if mentioned)
## Conclusion

Keep the language simple, engaging, and easy for students to understand.

Classroom Transcript:
"${transcript}"`;

      const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: "system", content: "You are a helpful educational AI assistant for inclusive classrooms." },
            { role: "user", content: prompt }
          ],
          temperature: 0.5,
          max_tokens: 1024
        })
      });

      if (!groqResponse.ok) {
        const errData = await groqResponse.json().catch(() => ({}));
        return res.status(groqResponse.status).json({
          error: { message: errData.error?.message || "Failed to communicate with Groq API" }
        });
      }

      const data = await groqResponse.json();
      if (data.choices && data.choices.length > 0) {
        return res.json({ summary: data.choices[0].message.content });
      } else {
        return res.status(500).json({ error: { message: "Invalid response from Groq API." } });
      }
    } catch (error: any) {
      console.error("Server Groq Error:", error);
      return res.status(500).json({ error: { message: error.message || "Internal server error" } });
    }
  });

  
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
