#!/usr/bin/env python3
"""
Latency Profiling Script for Kixora AI Shopping Assistant.
Measures real per-stage latency breakdown across LangGraph nodes:
  - router_ms
  - data_node_ms (extraction_llm_ms + mcp_or_rag_ms)
  - time_to_ui_action_ms (from request start until UI action is available/emitted)
  - respond_ttft_ms (time from respond_node start until first token generated)
  - total_ms (end-to-end turn duration)

Usage:
  PYTHONPATH=. python scripts/profile_latency.py [--json] [--warmup]
"""

import asyncio
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

# Ensure project root is in path
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from langchain_core.messages import HumanMessage
from agent.graph import create_agent
from agent.mcp_client import InProcessMCPClient, StdioMCPClient
from agent.nodes.helpers import get_default_llm, get_router_llm
from config import settings
from rag.retriever import PolicyRetriever


class TurnLatencyTracker:
    def __init__(self, query_id: str, query_text: str):
        self.query_id = query_id
        self.query_text = query_text
        self.start_time = 0.0
        self.end_time = 0.0

        # Stage timestamps
        self.node_starts: dict[str, float] = {}
        self.node_ends: dict[str, float] = {}
        self.llm_starts: dict[str, list[float]] = {}
        self.llm_ends: dict[str, list[float]] = {}
        self.first_token_time: float | None = None
        self.ui_action_time: float | None = None
        self.ui_action: str = "NONE"
        self.reasoning_tokens: int = 0

    def record_event(self, ev: dict[str, Any]):
        now = time.perf_counter()
        ev_type = ev.get("event")
        metadata = ev.get("metadata", {}) or {}
        node = metadata.get("langgraph_node") or ev.get("name")

        if ev_type == "on_chain_start" and node:
            if node not in self.node_starts and node not in ("LangGraph", "AgentState"):
                self.node_starts[node] = now

        elif ev_type == "on_chain_end" and node:
            if node not in ("LangGraph", "AgentState"):
                self.node_ends[node] = now
                # If this is a data node ending, record ui_action availability
                if node in ("product", "policy", "cart", "order", "action") and self.ui_action_time is None:
                    self.ui_action_time = now
                    output = ev.get("data", {}).get("output", {})
                    if isinstance(output, dict):
                        self.ui_action = output.get("ui_action", "NONE")

        elif ev_type == "on_chat_model_start":
            current_node = metadata.get("langgraph_node", "unknown")
            self.llm_starts.setdefault(current_node, []).append(now)

        elif ev_type == "on_chat_model_end":
            current_node = metadata.get("langgraph_node", "unknown")
            self.llm_ends.setdefault(current_node, []).append(now)
            out = ev.get("data", {}).get("output")
            if out:
                usage = getattr(out, "usage_metadata", {}) or {}
                if isinstance(usage, dict):
                    reasoning = usage.get("output_token_details", {}).get("reasoning", 0)
                    self.reasoning_tokens += reasoning

        elif ev_type == "on_chat_model_stream":
            current_node = metadata.get("langgraph_node")
            tags = ev.get("tags") or []
            if (current_node == "respond" or "final_response" in tags) and self.first_token_time is None:
                chunk = ev.get("data", {}).get("chunk")
                content = getattr(chunk, "content", None) if chunk else None
                if content:
                    self.first_token_time = now

    def compute_metrics(self) -> dict[str, Any]:
        total_ms = (self.end_time - self.start_time) * 1000

        # Router latency
        r_start = self.node_starts.get("router", 0)
        r_end = self.node_ends.get("router", 0)
        router_ms = (r_end - r_start) * 1000 if r_start and r_end else 0.0

        # Data node identification
        data_node_name = None
        for cand in ("product", "policy", "cart", "action", "order", "chitchat", "handoff"):
            if cand in self.node_starts:
                data_node_name = cand
                break

        data_node_ms = 0.0
        extraction_llm_ms = 0.0
        mcp_or_rag_ms = 0.0

        if data_node_name:
            dn_start = self.node_starts.get(data_node_name, 0)
            dn_end = self.node_ends.get(data_node_name, 0)
            data_node_ms = (dn_end - dn_start) * 1000 if dn_start and dn_end else 0.0

            # Extraction LLM duration inside data node
            llm_starts = self.llm_starts.get(data_node_name, [])
            llm_ends = self.llm_ends.get(data_node_name, [])
            if llm_starts and llm_ends:
                extraction_llm_ms = sum((e - s) * 1000 for s, e in zip(llm_starts, llm_ends))
                mcp_or_rag_ms = max(0.0, data_node_ms - extraction_llm_ms)
            else:
                mcp_or_rag_ms = data_node_ms

        # Time to First UI Action (from turn start)
        if self.ui_action_time:
            time_to_ui_action_ms = (self.ui_action_time - self.start_time) * 1000
        else:
            time_to_ui_action_ms = total_ms

        # Respond TTFT (time from respond node start to first token)
        respond_start = self.node_starts.get("respond", 0)
        if respond_start and self.first_token_time:
            respond_ttft_ms = (self.first_token_time - respond_start) * 1000
        else:
            respond_ttft_ms = 0.0

        return {
            "query_id": self.query_id,
            "query_text": self.query_text,
            "data_node": data_node_name or "none",
            "ui_action": self.ui_action,
            "router_ms": round(router_ms, 1),
            "data_node_ms": round(data_node_ms, 1),
            "extraction_llm_ms": round(extraction_llm_ms, 1),
            "mcp_or_rag_ms": round(mcp_or_rag_ms, 1),
            "time_to_ui_action_ms": round(time_to_ui_action_ms, 1),
            "respond_ttft_ms": round(respond_ttft_ms, 1),
            "reasoning_tokens": self.reasoning_tokens,
            "total_ms": round(total_ms, 1),
        }


SAMPLE_PRODUCTS = [
    {
        "_id": "6511a7b8c1234567890abc01",
        "id": "6511a7b8c1234567890abc01",
        "productName": "Nike Air Zoom Pegasus 40",
        "productPrice": 130.0,
        "productCollection": "RUNNING",
        "productColors": ["Black", "White"],
        "productSizes": [40, 41, 42, 43, 44],
        "productLeftCount": 8,
        "ratingAvg": 4.8,
    },
    {
        "_id": "6511a7b8c1234567890abc02",
        "id": "6511a7b8c1234567890abc02",
        "productName": "Nike InfinityRN 4",
        "productPrice": 160.0,
        "productCollection": "RUNNING",
        "productColors": ["Blue", "White"],
        "productSizes": [41, 42, 43],
        "productLeftCount": 5,
        "ratingAvg": 4.7,
    },
]

BENCHMARK_QUERIES = [
    {
        "id": "1_product_search",
        "message": "Show me black running shoes under $120 in size 42",
        "setup_state": {},
    },
    {
        "id": "2_policy_rag",
        "message": "What is your return policy and how many days do I have?",
        "setup_state": {},
    },
    {
        "id": "3_comparison",
        "message": "Compare the first shoe with the second shoe side by side",
        "setup_state": {
            "last_shown_products": SAMPLE_PRODUCTS,
        },
    },
    {
        "id": "4_simple_greeting",
        "message": "Hello!",
        "setup_state": {},
    },
]


async def run_profiler(warmup: bool = False) -> list[dict[str, Any]]:
    llm = get_default_llm()
    router_llm = get_router_llm()
    policy_retriever = PolicyRetriever()

    if settings.use_mcp_stdio:
        mcp_client = StdioMCPClient()
    else:
        mcp_client = InProcessMCPClient()

    agent = create_agent(
        llm=llm,
        router_llm=router_llm,
        mcp_client=mcp_client,
        policy_retriever=policy_retriever,
    )

    if warmup:
        print("Running quick warmup turn...")
        try:
            await mcp_client.start()
            async for _ in agent.astream_events(
                {"messages": [HumanMessage(content="Show me white sneakers")]},
                config={"configurable": {"thread_id": "warmup_thread"}},
                version="v2",
            ):
                pass
        except Exception:
            pass

    results = []
    print("\n" + "=" * 90)
    print("  KIXORA AI ASSISTANT LATENCY PROFILER (PHASE P2 MEASUREMENT)")
    print(f"  Default Model: {settings.gemini_model} | Router Model: {settings.gemini_router_model} | Stdio MCP: {settings.use_mcp_stdio}")
    print("=" * 90)

    for item in BENCHMARK_QUERIES:
        qid = item["id"]
        msg = item["message"]
        print(f"\n[Benchmarking {qid}] Query: '{msg}'")

        tracker = TurnLatencyTracker(query_id=qid, query_text=msg)
        state_input: dict[str, Any] = {
            "messages": [HumanMessage(content=msg)],
            "cart_snapshot": [],
            "current_route": "/products",
            **item.get("setup_state", {}),
        }
        config = {
            "configurable": {
                "thread_id": f"bench_{qid}_{int(time.time())}",
                "user_id": "guest",
                "auth_token": "",
            }
        }

        tracker.start_time = time.perf_counter()
        async for ev in agent.astream_events(state_input, config=config, version="v2"):
            tracker.record_event(ev)
        tracker.end_time = time.perf_counter()

        metrics = tracker.compute_metrics()
        results.append(metrics)
        print(f"  -> Total: {metrics['total_ms']}ms | Router: {metrics['router_ms']}ms | DataNode: {metrics['data_node_ms']}ms (Extract: {metrics['extraction_llm_ms']}ms) | TTFT: {metrics['respond_ttft_ms']}ms | TTFU: {metrics['time_to_ui_action_ms']}ms")

    return results


def print_ascii_table(results: list[dict[str, Any]]):
    header = f"| {'Query ID':<18} | {'Router (ms)':<11} | {'DataNode (ms)':<13} | {'Extract (ms)':<12} | {'MCP/RAG (ms)':<12} | {'TTFT (ms)':<10} | {'TTFU (ms)':<10} | {'Thoughts':<8} | {'Total (ms)':<11} |"
    sep = f"|{'-'*20}|{'-'*13}|{'-'*15}|{'-'*14}|{'-'*14}|{'-'*12}|{'-'*12}|{'-'*10}|{'-'*13}|"

    print("\n" + "=" * len(header))
    print("  LATENCY BENCHMARK REPORT TABLE")
    print("=" * len(header))
    print(header)
    print(sep)
    for r in results:
        row = (
            f"| {r['query_id']:<18} "
            f"| {r['router_ms']:<11} "
            f"| {r['data_node_ms']:<13} "
            f"| {r['extraction_llm_ms']:<12} "
            f"| {r['mcp_or_rag_ms']:<12} "
            f"| {r['respond_ttft_ms']:<10} "
            f"| {r['time_to_ui_action_ms']:<10} "
            f"| {r.get('reasoning_tokens', 0):<8} "
            f"| {r['total_ms']:<11} |"
        )
        print(row)
    print(sep + "\n")


if __name__ == "__main__":
    warmup_flag = "--warmup" in sys.argv
    results = asyncio.run(run_profiler(warmup=warmup_flag))
    print_ascii_table(results)

    if "--json" in sys.argv:
        print(json.dumps(results, indent=2))
