import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants";
import { ScopeChecklist } from "../types";

let aiInstance: GoogleGenAI | null = null;

export const initializeGemini = (apiKey: string) => {
  aiInstance = new GoogleGenAI({ apiKey });
};

export const generateStream = async (
  prompt: string, 
  history: { role: string; content: string }[]
): Promise<AsyncGenerator<string, void, unknown>> => {
  if (!aiInstance) {
    throw new Error("API Key not set");
  }

  // Use gemini-3-pro-preview for complex reasoning and high quality reports
  const modelId = "gemini-3-pro-preview";

  // Filter history to only include last few turns to maintain context but avoid token limits if conversation gets huge
  // Map 'user' and 'model' roles correctly.
  const contents = history.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }]
  }));
  
  // Add the new user prompt
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  try {
    const responseStream = await aiInstance.models.generateContentStream({
      model: modelId,
      contents: contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingBudget: 4096 }, // Enable thinking for better reasoning on vulnerability reports
      },
    });

    return (async function* () {
      for await (const chunk of responseStream) {
         // The SDK types might be tricky, safely extracting text
         const text = chunk.text;
         if (text) {
            yield text;
         }
      }
    })();
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

export const generateScopeChecklist = async (scopeText: string): Promise<ScopeChecklist> => {
  if (!aiInstance) {
    throw new Error("API Key not set");
  }

  const modelId = "gemini-3-flash-preview"; // Flash is sufficient and faster for structured extraction

  const prompt = `
    Analyze the following bug bounty program scope and generate a comprehensive, actionable checklist for a researcher.
    
    Scope Input:
    "${scopeText}"

    Requirements:
    1. Extract the program name (or use a generic name if not found).
    2. Create a list of specific, actionable tasks based on the scope.
    3. Group tasks into logical categories (e.g., "Reconnaissance", "Auth Testing", "Business Logic", "Reporting").
    4. Ensure tasks are ethical and within scope.
    5. Include tasks for checking excluded items if mentioned (e.g., "Verify X is NOT tested").
  `;

  try {
    const response = await aiInstance.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            programName: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  task: { type: Type.STRING },
                },
                required: ["category", "task"]
              }
            }
          },
          required: ["programName", "items"]
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) throw new Error("No response text");

    const parsed = JSON.parse(jsonText);
    
    // Transform to match internal interface with IDs and completion state
    return {
      programName: parsed.programName || "Target Program",
      items: parsed.items.map((item: any, index: number) => ({
        id: `chk-${index}-${Date.now()}`,
        category: item.category,
        task: item.task,
        isCompleted: false
      }))
    };

  } catch (error) {
    console.error("Gemini Checklist Error:", error);
    throw error;
  }
};
