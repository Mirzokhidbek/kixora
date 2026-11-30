from typing import Any
from langgraph.graph import END, START, StateGraph

try:
    from agent.mcp_client import KixoraMCPClient
    from agent.nodes import AgentNodes
    from agent.state import AgentState
    from rag.retriever import PolicyRetriever
except ImportError:
    from .mcp_client import KixoraMCPClient
    from .nodes import AgentNodes
    from .state import AgentState
    from ..rag.retriever import PolicyRetriever


def route_by_intent(state: AgentState) -> str:
    """Route from router node to appropriate worker node based on classified intent."""
    intent = state.get("intent", "product")
    valid_intents = {
        "product",
        "policy",
        "order",
        "cart",
        "action",
        "chitchat",
        "handoff",
    }
    if intent in valid_intents:
        return intent
    return "product"


def create_agent(
    checkpointer: Any = None,
    llm: Any = None,
    router_llm: Any = None,
    mcp_client: KixoraMCPClient | None = None,
    policy_retriever: PolicyRetriever | None = None,
    catalog_index: Any = None,
):
    """
    Assembles and compiles the Kixora Shopping Assistant LangGraph agent.

    Flow:
      START -> reset_turn -> router -> [product | policy | order | cart | action | chitchat | handoff] -> respond -> END
    """
    nodes = AgentNodes(
        llm=llm,
        router_llm=router_llm,
        mcp_client=mcp_client,
        policy_retriever=policy_retriever,
        catalog_index=catalog_index,
    )

    builder = StateGraph(AgentState)

    # 1. Register Nodes
    builder.add_node("reset_turn", nodes.reset_turn_node)
    builder.add_node("router", nodes.router_node)
    builder.add_node("product", nodes.product_node)
    builder.add_node("policy", nodes.policy_node)
    builder.add_node("order", nodes.order_node)
    builder.add_node("cart", nodes.cart_node)
    builder.add_node("action", nodes.action_node)
    builder.add_node("chitchat", nodes.chitchat_node)
    builder.add_node("handoff", nodes.handoff_node)
    builder.add_node("respond", nodes.respond_node)

    # 2. Sequential & Conditional Edges
    builder.add_edge(START, "reset_turn")
    builder.add_edge("reset_turn", "router")

    builder.add_conditional_edges(
        "router",
        route_by_intent,
        {
            "product": "product",
            "policy": "policy",
            "order": "order",
            "cart": "cart",
            "action": "action",
            "chitchat": "chitchat",
            "handoff": "handoff",
        },
    )

    # All worker nodes converge into respond node
    builder.add_edge("product", "respond")
    builder.add_edge("policy", "respond")
    builder.add_edge("order", "respond")
    builder.add_edge("cart", "respond")
    builder.add_edge("action", "respond")
    builder.add_edge("chitchat", "respond")
    builder.add_edge("handoff", "respond")

    builder.add_edge("respond", END)

    return builder.compile(checkpointer=checkpointer)
