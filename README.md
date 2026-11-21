# AI Chef Assistant 🍳

AI Chef Assistant is a simple cooking companion that helps you decide what to cook with the ingredients you already have.

Add ingredients manually or upload a photo, choose your preferences, and get recipe suggestions with cooking instructions.

## Features

- Add ingredients manually or upload an ingredient photo.
- Generate recipes using AI.
- Choose dietary preferences and meal types.
- Set cooking time, servings, and experience level.
- Add custom cooking instructions.
- Follow recipes using an interactive Cooking Mode.
- Check off ingredients while cooking.
- Copy and print recipes.
- Save favourite recipes in My Kitchen.
- View recently generated recipes.
- Responsive design for mobile and desktop.

## Tech Stack

**Frontend**
- HTML
- CSS
- JavaScript
- GSAP

**Backend**
- Python
- FastAPI
- LangChain
- OpenRouter
- Tavily Search API

**Tools**
- uv
- Uvicorn
- Git and GitHub

## Project Structure

```text
Chefs/
│
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── main.py
│   ├── prompts.py
│   └── tools.py
│
├── frontend/
│   ├── index.html
│   ├── styles.css
│   ├── recipe-results.css
│   ├── my-kitchen.css
│   ├── my-kitchen.js
│   ├── cooking-mode.css
│   ├── cooking-mode.js
│   └── app.js
│
├── .venv/
├── .gitignore
├── README.md
└── requirements.txt
```

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd AI-Chef-Assistant
```

### 2. Create a virtual environment

```bash
uv venv
```

Activate it on Windows:

```bash
.venv\Scripts\activate
```

### 3. Install dependencies

```bash
uv pip install -r requirements.txt
```

### 4. Configure API keys

Open the `backend` folder and create a `.env` file.

Use the following format:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
TAVILY_API_KEY=your_tavily_api_key
```

Get your API keys from:

- [OpenRouter](https://openrouter.ai/)
- [Tavily](https://tavily.com/)

Keep your actual `.env` file private. Never upload API keys to GitHub.

### 5. Run the application

Navigate to the backend folder:

```bash
cd backend
```

Start the FastAPI server:

```bash
uvicorn main:app --reload --port 8000
```

Open the application:

```text
http://127.0.0.1:8000
```

## How It Works

1. Add your available ingredients or upload a photo.
2. Select your cooking preferences.
3. Add any additional instructions.
4. Generate a recipe.
5. Follow the cooking instructions.
6. Save your favourite recipes for later.

## Future Improvements

- User authentication and personal accounts.
- Recipe history with database storage.
- Nutritional information and calorie estimation.
- Shopping list generation.
- Multilingual recipe suggestions.
