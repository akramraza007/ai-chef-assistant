
import os
from typing import Any, Dict

from dotenv import load_dotenv
from langchain_core.tools import tool
from tavily import TavilyClient

load_dotenv()

tavily_api_key = os.getenv("TAVILY_API_KEY")

if not tavily_api_key:
    raise RuntimeError("TAVILY_API_KEY is missing from your .env file.")

tavily_client = TavilyClient(api_key=tavily_api_key)


@tool
def web_search(query: str) -> Dict[str, Any]:
    """Search the web for recipe ideas, cooking techniques, and ingredient pairings."""

    return tavily_client.search(query, max_results=3)


# Tools available to the AI agent
tools = [web_search]
