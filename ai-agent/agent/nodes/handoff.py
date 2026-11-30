from typing import Any
from langchain_core.runnables import RunnableConfig
from agent.state import AgentState
from schemas.contracts import UIActionType


async def chitchat_node(state: AgentState, config: RunnableConfig) -> dict[str, Any]:
    """Handles polite greetings and friendly concierge conversation."""
    direct = state.get("direct_response")
    result: dict[str, Any] = {
        "ui_action": UIActionType.NONE.value,
        "facts": {"type": "chitchat"},
    }
    if direct:
        result["direct_response"] = direct
    return result


async def handoff_node(state: AgentState, config: RunnableConfig) -> dict[str, Any]:
    """Provides direct contact instructions for unsupported topics or human escalation."""
    return {
        "ui_action": UIActionType.NONE.value,
        "direct_response": (
            "For inquiries outside our automated services, please reach out to our "
            "concierge customer care team via the contact form on our Help page."
        ),
    }
