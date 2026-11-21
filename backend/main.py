
import os
import base64
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Form, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from langchain.agents import create_agent
from langchain.chat_models import init_chat_model

from prompts import SYSTEM_PROMPT
from tools import tools


BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent

load_dotenv(PROJECT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_MODEL = os.getenv(
    "OPENROUTER_MODEL",
    "openai/gpt-4o-mini"
)

if not OPENROUTER_API_KEY:
    raise RuntimeError("OPENROUTER_API_KEY is missing.")

app = FastAPI(
    title="AI Chef Assistant",
    description="Generate recipes from ingredients and food images.",
    version="1.0.0"
)

model = init_chat_model(
    OPENROUTER_MODEL,
    model_provider="openai",
    api_key=OPENROUTER_API_KEY,
    base_url="https://openrouter.ai/api/v1"
)

agent = create_agent(
    model=model,
    tools=tools,
    system_prompt=SYSTEM_PROMPT
)

FRONTEND_DIR = PROJECT_DIR / "frontend"

app.mount(
    "/static",
    StaticFiles(directory=str(FRONTEND_DIR)),
    name="static"
)


@app.get("/")
async def home():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "AI Chef Assistant"
    }


@app.post("/api/recipes")
async def generate_recipe(
    ingredients: str = Form(""),
    diet: str = Form("Any"),
    meal_type: str = Form("Any"),
    skill_level: str = Form("Beginner"),
    cooking_time: int = Form(30),
    servings: int = Form(2),
    custom_notes: str = Form(""),
    image: UploadFile | None = File(None)
):
    try:
        if not ingredients.strip() and image is None:
            raise HTTPException(
                status_code=400,
                detail="Please add ingredients or upload a food image."
            )

        if cooking_time < 5 or cooking_time > 240:
            raise HTTPException(
                status_code=400,
                detail="Cooking time must be between 5 and 240 minutes."
            )

        if servings < 1 or servings > 20:
            raise HTTPException(
                status_code=400,
                detail="Servings must be between 1 and 20."
            )

        user_prompt = f"""
You are an expert cooking assistant.

Available ingredients:
{ingredients.strip() or "Identify ingredients from the uploaded image."}

Dietary preference:
{diet}

Meal type:
{meal_type}

Cooking experience:
{skill_level}

Maximum cooking time:
{cooking_time} minutes

Number of servings:
{servings}

Additional instructions:
{custom_notes.strip() or "No additional instructions."}

Instructions:
1. Identify the ingredients visible in the uploaded image, if provided.
2. Suggest a practical recipe using the available ingredients.
3. Respect the dietary preference and meal type.
4. Keep the cooking time within the requested limit.
5. Give ingredient quantities for the requested servings.
6. Explain the cooking steps clearly.
7. Mention optional ingredients separately.
8. Use Markdown headings and lists.
"""

        message_content = [
            {
                "type": "text",
                "text": user_prompt
            }
        ]

        if image is not None:
            allowed_types = {
                "image/jpeg",
                "image/png",
                "image/webp"
            }

            if image.content_type not in allowed_types:
                raise HTTPException(
                    status_code=400,
                    detail="Please upload a JPG, PNG or WEBP image."
                )

            image_bytes = await image.read()

            if not image_bytes:
                raise HTTPException(
                    status_code=400,
                    detail="The uploaded image is empty."
                )

            if len(image_bytes) > 10 * 1024 * 1024:
                raise HTTPException(
                    status_code=400,
                    detail="Image size must be smaller than 10 MB."
                )

            encoded_image = base64.b64encode(
                image_bytes
            ).decode("utf-8")

            image_url = (
                f"data:{image.content_type};base64,{encoded_image}"
            )

            message_content.append(
                {
                    "type": "image_url",
                    "image_url": {
                        "url": image_url
                    }
                }
            )

        response = await agent.ainvoke(
            {
                "messages": [
                    {
                        "role": "user",
                        "content": message_content
                    }
                ]
            }
        )

        messages = response.get("messages", [])

        if not messages:
            raise RuntimeError("The AI returned an empty response.")

        recipe = messages[-1].content

        if isinstance(recipe, list):
            recipe = "\n".join(
                item.get("text", "")
                for item in recipe
                if isinstance(item, dict)
                and item.get("type") == "text"
            )

        if not isinstance(recipe, str) or not recipe.strip():
            raise RuntimeError("The AI returned an empty recipe.")

        return {
            "result": recipe
        }

    except HTTPException:
        raise

    except Exception as error:
        print(f"Recipe generation error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Recipe generation failed. Please try again."
        )
