import pytest
from tests.run_eval import run_evaluation_suite


@pytest.mark.asyncio
async def test_all_30_eval_cases_pass_dry_run():
    """Verifies that the entire 30-case evaluation suite executes and passes 100% offline."""
    exit_code = await run_evaluation_suite(dry_run=True)
    assert exit_code == 0, "Expected all 30 evaluation test cases to pass (exit code 0)"
