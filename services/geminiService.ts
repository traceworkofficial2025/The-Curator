import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants";
import { ScopeChecklist } from "../types";

let aiInstance: GoogleGenAI | null = null;

export const initializeGemini = (apiKey: string) => {
  aiInstance = new GoogleGenAI({ apiKey });
};

// Helper to enforce Gemini's strict User -> Model -> User turn policy
const sanitizeHistory = (history: { role: string; content: string }[]) => {
  const clean: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
  
  // 1. Filter valid roles only (Exclude system messages)
  const filtered = history.filter(m => m.role === 'user' || m.role === 'model');

  for (const msg of filtered) {
    const role = msg.role as 'user' | 'model';
    
    if (clean.length === 0) {
      // History must start with User. If first msg is Model, ignore it (orphaned).
      if (role === 'user') {
        clean.push({ role, parts: [{ text: msg.content }] });
      }
    } else {
      const last = clean[clean.length - 1];
      if (last.role === role) {
        // Merge consecutive messages of the same role
        // This fixes issues where a filtered system message left two Users adjacent
        last.parts[0].text += "\n\n" + msg.content;
      } else {
        clean.push({ role, parts: [{ text: msg.content }] });
      }
    }
  }

  return clean;
};

export const generateStream = async (
  prompt: string, 
  history: { role: string; content: string }[]
): Promise<AsyncGenerator<string, void, unknown>> => {
  if (!aiInstance) {
    throw new Error("API Key not set");
  }

  // Use gemini-3-flash-preview for speed and reliability
  const modelId = "gemini-3-flash-preview";

  // Sanitize history to prevent API errors
  const contents = sanitizeHistory(history);

  // Check strict turn taking for the new prompt
  if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    // If the last message in history was User (e.g. previous error/interruption), 
    // we append the new prompt to it rather than creating a new 'User' turn,
    // which would cause a "User, User" sequence error.
    contents[contents.length - 1].parts[0].text += "\n\n" + prompt;
  } else {
    // Standard case: Last was Model, so we add new User prompt.
    contents.push({ role: 'user', parts: [{ text: prompt }] });
  }

  try {
    const responseStream = await aiInstance.models.generateContentStream({
      model: modelId,
      contents: contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    return (async function* () {
      for await (const chunk of responseStream) {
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

  const modelId = "gemini-3-flash-preview"; 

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