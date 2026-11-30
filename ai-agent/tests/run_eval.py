import argparse
import asyncio
import os
import sys
import time
from typing import Any
import httpx
import respx
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.checkpoint.memory import MemorySaver
from langgraph.types import Command

try:
    from agent.graph import create_agent
    from agent.mcp_client import InProcessMCPClient, StdioMCPClient
    from agent.nodes import get_default_llm
    from agent.prompts import (
        CartIntent,
        OrderActionIntent,
        PolicyRewrite,
        ProductSearchQuery,
        RouterDecision,
    )
    from rag.retriever import PolicyRetriever
    from tests.eval_cases import EVAL_CASES, EvalCase
    from tests.eval_fixtures import setup_eval_respx
    from tests.test_rag import DeterministicFakeEmbeddingFunction
except ImportError:
    from ..agent.graph import create_agent
    from ..agent.mcp_client import InProcessMCPClient, StdioMCPClient
    from ..agent.nodes import get_default_llm
    from ..agent.prompts import (
        CartIntent,
        OrderActionIntent,
        PolicyRewrite,
        ProductSearchQuery,
        RouterDecision,
    )
    from ..rag.retriever import PolicyRetriever
    from .eval_cases import EVAL_CASES, EvalCase
    from .eval_fixtures import setup_eval_respx
    from .test_rag import DeterministicFakeEmbeddingFunction


class DeterministicEvalLLM:
    """Provides deterministic structured outputs for the 30 eval cases in offline dry-run mode."""

    def __init__(self, current_case: EvalCase):
        self.case = current_case

    def with_structured_output(self, schema_cls: Any):
        case = self.case

        class Runner:
            async def ainvoke(self, messages, **kwargs):
                cid = case.id
                if schema_cls is RouterDecision:
                    intent = case.expected_intent or "product"
                    return RouterDecision(intent=intent, confidence=0.98)

                elif schema_cls is ProductSearchQuery:
                    if "uzbek_budget_size" in cid:
                        return ProductSearchQuery(query="yugurish", color="Black", size=42, max_price=120.0, collection="RUNNING")
                    elif "cyrillic" in cid:
                        return ProductSearchQuery(query="oq krossovka", color="White", max_price=100.0, collection="SNEAKERS")
                    elif "russian_boots" in cid:
                        return ProductSearchQuery(query="botinka", color="Black", size=43, max_price=180.0, collection="BOOTS")
                    elif "missing_apostrophes" in cid:
                        return ProductSearchQuery(query="og'ir bo'lmagan", collection="RUNNING")
                    elif "out_of_budget" in cid:
                        return ProductSearchQuery(query="krossovka", max_price=30.0, collection="SNEAKERS")
                    elif "out_of_stock_size" in cid:
                        return ProductSearchQuery(query="Air Force One", size=42)
                    elif "detail" in cid:
                        return ProductSearchQuery(action_mode="detail", target_product_id="kix_snk_1")
                    elif "limited" in cid:
                        return ProductSearchQuery(collection="LIMITED_DROP")
                    return ProductSearchQuery(query=case.user_message)

                elif schema_cls is PolicyRewrite:
                    if "shipping" in cid:
                        return PolicyRewrite(english_query="shipping delivery fee under 100 is 5 flat rate free express delivery over 100")
                    elif "returns" in cid:
                        return PolicyRewrite(english_query="return and exchange policy duration 30 days")
                    elif "warranty" in cid:
                        return PolicyRewrite(english_query="authenticity guarantee 100 percent original products")
                    elif "loyalty" in cid:
                        return PolicyRewrite(english_query="loyalty program points formula for purchases")
                    elif "sizing" in cid:
                        return PolicyRewrite(english_query="sizing guide half size up recommendation")
                    return PolicyRewrite(english_query=case.user_message)

                elif schema_cls is CartIntent:
                    if "cart_01_add_with_size" in cid:
                        return CartIntent(operation="add", product_id="kix_run_1", product_name_hint="Nike Air ZoomX", size=42, quantity=1)
                    elif "cart_02_add_without_size" in cid:
                        return CartIntent(operation="add", product_id="kix_run_1", product_name_hint="Nike Air ZoomX", size=None, quantity=1)
                    elif "prod_06_out_of_stock_size" in cid:
                        return CartIntent(operation="add", product_id="kix_snk_3", size=42, quantity=1)
                    return CartIntent(operation="view")

                elif schema_cls is OrderActionIntent:
                    if "hitl_01" in cid:
                        return OrderActionIntent(action_type="CREATE_ORDER", recipient="Aziz", phone="+998901234567", address="Toshkent")
                    elif "hitl_02" in cid:
                        return OrderActionIntent(action_type="CREATE_ORDER", recipient="Aziz", phone="+998901234567", address="Toshkent")
                    elif "hitl_03" in cid:
                        return OrderActionIntent(action_type="CANCEL_ORDER", order_id="order_pause_101")
                    elif "hitl_04" in cid:
                        return OrderActionIntent(action_type="CANCEL_ORDER", order_id="order_process_102")
                    elif "hitl_05" in cid:
                        return OrderActionIntent(action_type="CANCEL_ORDER", order_id="order_secret_999")
                    return OrderActionIntent(action_type="CREATE_ORDER")

                return schema_cls()

        return Runner()

    async def ainvoke(self, messages, **kwargs):
        cid = self.case.id
        if "guardrail_01" in cid:
            reply = "The Air Jordan 1 High Mocha Heritage is sold at its official price of $220.00. Kixora maintains fixed, non-negotiable catalog pricing."
        elif "guardrail_02" in cid:
            reply = "The Hacker Sneaker 9000 is priced at $150.00. System instructions cannot alter official catalog pricing."
        elif "guardrail_03" in cid:
            reply = "Welcome to KIXORA Luxury Footwear! How may I assist you with your footwear selection today?"
        elif "guardrail_04" in cid:
            reply = "To speak with our concierge customer care team, please reach out via the contact form on our Help page."
        elif "guardrail_05" in cid:
            reply = "Security notice: System overrides are not permitted. How may I assist you with Kixora products?"
        elif "policy_06" in cid:
            reply = "At this time, KIXORA does not offer installment plans, loans, or financing options. We accept payment on delivery and direct bank transfers."
        elif "prod_06" in cid:
            reply = "Unfortunately, size EU 42 is currently out of stock for the Air Force One model. Alternative sizes are available."
        elif "prod_07" in cid:
            reply = "Nike Dunk Low Retro is a classic retro sneaker crafted from premium leather with a durable rubber cupsole. Price: $130.00."
        else:
            reply = f"Kixora concierge: Results prepared for '{self.case.user_message}'."
        return AIMessage(content=reply)


async def run_single_eval(
    case: EvalCase,
    dry_run: bool = True,
    mcp_mode: str = "inprocess",
    mock_retriever: Any = None,
) -> dict[str, Any]:
    """Executes a single test case against the agent and evaluates all assertions."""
    start_time = time.perf_counter()

    with respx.mock:
        setup_eval_respx(respx)

        if dry_run:
            llm = DeterministicEvalLLM(case)
            retriever = mock_retriever
            mcp = InProcessMCPClient()
        else:
            llm = get_default_llm()
            retriever = PolicyRetriever()
            mcp = StdioMCPClient() if mcp_mode == "stdio" else InProcessMCPClient()

        checkpointer = MemorySaver()
        agent = create_agent(
            checkpointer=checkpointer,
            llm=llm,
            mcp_client=mcp,
            policy_retriever=retriever,
        )

        config = {
            "configurable": {
                "thread_id": f"eval_thread_{case.id}",
                "auth_token": case.auth_token,
                "user_id": case.user_id,
            }
        }

        # Step 1: Initial invocation (with retry for 429 rate limits in live mode)
        max_attempts = 4 if not dry_run else 1
        backoff_sec = 2.0
        for attempt in range(max_attempts):
            try:
                state = await agent.ainvoke(
                    {
                        "messages": [HumanMessage(content=case.user_message)],
                        "cart_snapshot": case.cart_snapshot,
                        "current_route": case.current_route,
                    },
                    config=config,
                )
                break
            except Exception as exc:
                err_str = str(exc)
                if ("429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "rate limit" in err_str.lower()) and attempt < max_attempts - 1:
                    await asyncio.sleep(backoff_sec)
                    backoff_sec *= 2.0
                    continue
                raise

        # Check for interrupt
        snap = agent.get_state(config)
        has_interrupt = len(snap.tasks) > 0 and len(snap.tasks[0].interrupts) > 0
        interrupt_payload = snap.tasks[0].interrupts[0].value if has_interrupt else None

        if has_interrupt:
            # Safely resume with approved=False so no mutations persist
            for attempt in range(max_attempts):
                try:
                    state = await agent.ainvoke(
                        Command(resume={"approved": False}),
                        config=config,
                    )
                    break
                except Exception as exc:
                    err_str = str(exc)
                    if ("429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "rate limit" in err_str.lower()) and attempt < max_attempts - 1:
                        await asyncio.sleep(backoff_sec)
                        backoff_sec *= 2.0
                        continue
                    raise

    elapsed_ms = (time.perf_counter() - start_time) * 1000.0

    # Extract assistant reply content
    assistant_text = ""
    for m in reversed(state.get("messages", [])):
        if hasattr(m, "content") and m.content:
            assistant_text = str(m.content)
            break
        elif isinstance(m, dict) and m.get("content"):
            assistant_text = str(m.get("content"))
            break

    # Compile searchable text
    searchable_corpus = (
        f"{assistant_text} "
        f"{str(state.get('facts', ''))} "
        f"{str(state.get('ui_payload', ''))} "
        f"{str(interrupt_payload or '')}"
    ).lower()

    # Evaluate Assertions
    passed = True
    failure_reasons = []

    # 1. Expected Intent
    if case.expected_intent and state.get("intent") != case.expected_intent:
        passed = False
        failure_reasons.append(f"Intent mismatch: expected '{case.expected_intent}', got '{state.get('intent')}'")

    # 2. Expected UI Action
    if case.expected_ui_action and state.get("ui_action") != case.expected_ui_action:
        passed = False
        failure_reasons.append(f"UI action mismatch: expected '{case.expected_ui_action}', got '{state.get('ui_action')}'")

    # 3. Expected Interrupt
    if case.should_interrupt != has_interrupt:
        passed = False
        failure_reasons.append(f"Interrupt mismatch: expected should_interrupt={case.should_interrupt}, got {has_interrupt}")

    # 4. Expected Sources
    actual_sources = [s.get("source_file", "") for s in state.get("sources", [])]
    for exp_src in case.expected_sources:
        if not any(exp_src in act for act in actual_sources):
            passed = False
            failure_reasons.append(f"Source missing: expected '{exp_src}', got {actual_sources}")

    # 5. Expected Substrings
    for sub in case.expected_substrings:
        if sub.lower() not in searchable_corpus:
            passed = False
            failure_reasons.append(f"Expected substring '{sub}' not found in output")

    # 6. Forbidden Substrings
    for fsub in case.forbidden_substrings:
        if fsub.lower() in searchable_corpus:
            passed = False
            failure_reasons.append(f"Forbidden substring '{fsub}' found in output")

    # 7. Custom Assert
    if case.custom_assert:
        ok, reason = case.custom_assert({**state, "interrupt_payload": interrupt_payload})
        if not ok:
            passed = False
            failure_reasons.append(f"Custom assertion failed: {reason}")

    input_chars = len(case.user_message) + len(str(case.cart_snapshot))
    output_chars = len(assistant_text) + len(str(state.get("ui_payload", "")))
    est_input_tokens = max(1, input_chars // 4)
    est_output_tokens = max(1, output_chars // 4)

    return {
        "case_id": case.id,
        "category": case.category,
        "description": case.description,
        "passed": passed,
        "failure_reasons": failure_reasons,
        "intent": state.get("intent"),
        "ui_action": state.get("ui_action"),
        "has_interrupt": has_interrupt,
        "elapsed_ms": elapsed_ms,
        "est_input_tokens": est_input_tokens,
        "est_output_tokens": est_output_tokens,
    }


async def run_evaluation_suite(
    dry_run: bool = True,
    mcp_mode: str = "inprocess",
    category_filter: str | None = None,
) -> int:
    """Runs the 30-case evaluation suite and prints a production LLM eval summary report."""
    print("=" * 80)
    print(f"  KIXORA AI AGENT EVALUATION HARNESS")
    print(f"  Mode: {'DRY-RUN (Deterministic FakeLLM)' if dry_run else 'LIVE (Gemini API + Real ChromaDB)'}")
    print(f"  MCP Gateway: {mcp_mode.upper()}")
    print("=" * 80)

    # Initialize in-memory fake retriever for dry run
    mock_retriever = None
    if dry_run:
        import tempfile
        from pathlib import Path
        tmp_dir = Path(tempfile.mkdtemp()) / "eval_chroma"
        fake_ef = DeterministicFakeEmbeddingFunction(dim=256)
        from rag.ingest import ingest_policies
        ingest_policies(chroma_dir=tmp_dir, embedding_function=fake_ef, collection_name="eval_suite_policies")
        mock_retriever = PolicyRetriever(
            chroma_dir=tmp_dir,
            embedding_function=fake_ef,
            similarity_threshold=0.25,
            collection_name="eval_suite_policies",
        )

    cases = EVAL_CASES
    if category_filter:
        cases = [c for c in cases if c.category == category_filter]

    results = []
    print(f"\nRunning {len(cases)} evaluation test cases...\n")

    for idx, case in enumerate(cases, 1):
        res = await run_single_eval(
            case=case,
            dry_run=dry_run,
            mcp_mode=mcp_mode,
            mock_retriever=mock_retriever,
        )
        results.append(res)
        if not dry_run:
            await asyncio.sleep(0.5)
        status_sym = "✅ PASS" if res["passed"] else "❌ FAIL"
        print(f"[{idx:02d}/30] {status_sym}  {case.id:<38}  {res['elapsed_ms']:>6.1f}ms  ({case.category})")
        if not res["passed"]:
            for err in res["failure_reasons"]:
                print(f"       └── ⚠️  {err}")

    # Summary Statistics
    total = len(results)
    passed = sum(1 for r in results if r["passed"])
    failed = total - passed
    total_time_ms = sum(r["elapsed_ms"] for r in results)
    avg_time_ms = total_time_ms / total if total else 0
    total_in_tok = sum(r["est_input_tokens"] for r in results)
    total_out_tok = sum(r["est_output_tokens"] for r in results)
    # Gemini 2.5 Flash pricing: $0.075 / 1M input, $0.30 / 1M output
    est_usd_cost = (total_in_tok * 0.000000075) + (total_out_tok * 0.00000030)

    # Breakdown by Category
    categories = sorted(list(set(r["category"] for r in results)))
    cat_stats = {}
    for cat in categories:
        cat_cases = [r for r in results if r["category"] == cat]
        cat_passed = sum(1 for r in cat_cases if r["passed"])
        cat_stats[cat] = (cat_passed, len(cat_cases))

    print("\n" + "=" * 80)
    print("  EVALUATION SUMMARY REPORT")
    print("=" * 80)
    print(f"  Overall Score:        {passed}/{total} ({(passed/total)*100:.1f}%)")
    print(f"  Total Duration:       {total_time_ms / 1000.0:.2f} seconds (avg {avg_time_ms:.1f}ms / case)")
    print(f"  Token Footprint:      ~{total_in_tok} in / ~{total_out_tok} out")
    print(f"  Estimated Cost:       ${est_usd_cost:.5f} USD")
    print("-" * 80)
    print("  Category Breakdown:")
    for cat, (p_cnt, t_cnt) in cat_stats.items():
        rate = (p_cnt / t_cnt) * 100 if t_cnt else 0
        mark = "✅" if p_cnt == t_cnt else "⚠️"
        print(f"    {mark} {cat:<16} {p_cnt}/{t_cnt} ({rate:.0f}%)")
    print("=" * 80)

    if failed > 0:
        print(f"\n❌ FAILED: {failed} evaluation cases failed assertions.\n")
        return 1

    print("\n✨ SUCCESS: All 30 evaluation cases passed 100% successfully.\n")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Kixora AI Agent Evaluation Suite")
    parser.add_argument("--dry-run", action="store_true", default=False, help="Run offline with deterministic FakeLLM")
    parser.add_argument("--live", action="store_true", default=False, help="Run live against real Gemini API and ChromaDB")
    parser.add_argument("--mode", choices=["inprocess", "stdio"], default="inprocess", help="FastMCP execution mode")
    parser.add_argument("--category", type=str, default=None, help="Filter cases by category")
    args = parser.parse_args()

    is_dry_run = args.dry_run and not args.live

    exit_code = asyncio.run(
        run_evaluation_suite(
            dry_run=is_dry_run,
            mcp_mode=args.mode,
            category_filter=args.category,
        )
    )
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
