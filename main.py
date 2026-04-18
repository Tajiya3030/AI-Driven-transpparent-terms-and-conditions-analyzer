import os
import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import re
from dotenv import load_dotenv

import google.generativeai as genai

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if GEMINI_API_KEY and GEMINI_API_KEY != "your_gemini_api_key_here":
    genai.configure(api_key=GEMINI_API_KEY)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Since extension can be anywhere
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TextPayload(BaseModel):
    text: str

def generate_questions_from_text(text: str) -> list:
    text_lower = text.lower()
    questions = []
    
    # 1. Third-Party Data Transfer
    if re.search(r"share.*third part", text_lower) or re.search(r"sell.*data", text_lower) or re.search(r"affiliate", text_lower):
        questions.append({"id": "q1", "text": "This company reserves the right to share or sell your data to third parties. Do you accept this?", "harmful_answer": "yes", "alert_message": "WARNING: By selecting Yes, you are allowing this website to sell your personal data!"})

    # 2. Auto-Renewal Subscription
    if re.search(r"auto.*renew", text_lower) or re.search(r"automatically renew", text_lower) or re.search(r"recurring billing", text_lower):
        questions.append({"id": "q2", "text": "You are agreeing to an auto-renewing subscription that may be difficult to cancel. Do you accept?", "harmful_answer": "yes", "alert_message": "WARNING: Be prepared for unexpected, recurring billing charges that may be hard to stop."})

    # 3. Forced Arbitration / Waiving Rights
    if re.search(r"waive.*class action", text_lower) or re.search(r"arbitration", text_lower):
        questions.append({"id": "q3", "text": "This agreement forces you into arbitration and waives your right to a class-action lawsuit. Do you accept?", "harmful_answer": "yes", "alert_message": "WARNING: By selecting Yes, you give up critical legal rights to sue if the company wrongs you."})

    # 4. Content Ownership / Safe Clause
    if re.search(r"we own.*content", text_lower) or re.search(r"retain ownership", text_lower):
        questions.append({"id": "q4", "text": "The service provider claims ownership over any user-generated content you upload. Do you accept?", "harmful_answer": "yes", "alert_message": "WARNING: The company will own your photos or text content permanently if you say Yes."})

    # 5. Right to modify terms
    if re.search(r"modify.*without notice", text_lower) or re.search(r"change.*at any time", text_lower):
        questions.append({"id": "q5", "text": "The company can change these terms at any time without directly notifying you. Do you accept?", "harmful_answer": "yes", "alert_message": "WARNING: The company can bind you to new rules in the future without your explicit consent."})

    if not questions:
        questions.append({"id": "q_safe", "text": "We did not detect any highly aggressive dark patterns here. Have you briefly skimmed the terms?", "harmful_answer": "no", "alert_message": "It is always best to skim the terms before proceeding!"})
        
    return questions

def generate_questions_with_ai(text: str) -> list:
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        print("Using offline Regex matching due to missing GEMINI_API_KEY.")
        return generate_questions_from_text(text)

    try:
        model = genai.GenerativeModel("gemini-1.5-flash", system_instruction='''
            You are a strict Legal Terms & Conditions Analyzer. Your goal is to detect up to 5 dark patterns or potentially harmful clauses (like data selling, auto-renew, forced arbitration, unexpected content ownership grabs, right to change terms without notice) from the input text.
            If you find dangerous clauses, format your answer EXACTLY as a JSON array of objects representing yes/no questions you want to ask the user, so they acknowledge the risk.
            Each object MUST have these properties:
            "id": string (e.g. "q1")
            "text": string (The question phrased so that 'yes' means they are explicitly agreeing to the bad thing)
            "harmful_answer": string (Always "yes")
            "alert_message": string (A warning message explaining what they just agreed to)
            Do NOT include markdown, code fences or additional text. Just output pure JSON.
            If NO dark patterns exist, return an empty array [].
        ''')
        
        # To avoid context limits and save tokens, pass maximum 25000 chars
        response = model.generate_content(f"Extract dark patterns into JSON:\n\n{text[:25000]}")
        response_text = response.text.strip()
        
        # Clean up possible markdown code blocks often emitted by LLMs
        if response_text.startswith("```json"):
            response_text = response_text[7:]
        elif response_text.startswith("```"):
            response_text = response_text[3:]
        if response_text.endswith("```"):
            response_text = response_text[:-3]
            
        questions = json.loads(response_text.strip())
        
        if isinstance(questions, list):
            if not questions: # Empty array returned by LLM
                questions.append({"id": "q_safe", "text": "We did not detect any highly aggressive dark patterns here. Have you briefly skimmed the terms?", "harmful_answer": "no", "alert_message": "It is always best to skim the terms before proceeding!"})
            return questions
        else:
            raise ValueError("LLM did not return a list.")
            
    except Exception as e:
        print(f"LLM API Failed, falling back to offline Regex: {e}")
        return generate_questions_from_text(text)

@app.post("/analyze")
async def analyze_terms(payload: TextPayload):
    questions = generate_questions_with_ai(payload.text)
    return {"questions": questions}
    
