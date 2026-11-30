#!/usr/bin/env bash
# ==============================================================================
# KIXORA Environment Verification Script
# Verifies presence and consistency of required environment variables
# SECURITY: Never prints or leaks actual secret values.
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

ERRORS=0
WARNINGS=0

echo -e "${BLUE}================================================================${NC}"
echo -e "${BLUE}  KIXORA PRODUCTION ENVIRONMENT VERIFICATION                   ${NC}"
echo -e "${BLUE}================================================================${NC}"

# 1. Check Root .env
ROOT_ENV="${ROOT_DIR}/.env"
if [[ -f "${ROOT_ENV}" ]]; then
    echo -e "[${GREEN}FOUND${NC}] Root configuration: .env"
else
    echo -e "[${RED}MISSING${NC}] Root configuration: .env not found in ${ROOT_DIR}"
    ERRORS=$((ERRORS + 1))
fi

# 2. Check AI Agent .env
AI_ENV="${ROOT_DIR}/ai-agent/.env"
if [[ -f "${AI_ENV}" ]]; then
    echo -e "[${GREEN}FOUND${NC}] AI Agent configuration: ai-agent/.env"
else
    echo -e "[${RED}MISSING${NC}] AI Agent configuration: ai-agent/.env not found in ${ROOT_DIR}/ai-agent"
    ERRORS=$((ERRORS + 1))
fi

echo ""
echo -e "${BLUE}--- Checking Backend Environment Variables ---${NC}"

check_var_exists() {
    local file="$1"
    local var_name="$2"
    local is_required="$3"
    local desc="$4"

    if [[ ! -f "$file" ]]; then
        return
    fi

    # Read variable without evaluating (handles comments and empty lines)
    local val
    val=$(grep -E "^[[:space:]]*${var_name}=" "$file" 2>/dev/null | tail -n 1 | cut -d '=' -f2- | tr -d '\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true)

    if [[ -n "$val" ]]; then
        echo -e "  [${GREEN}SET${NC}]      ${var_name} (${desc})"
    else
        if [[ "$is_required" == "true" ]]; then
            echo -e "  [${RED}MISSING${NC}]  ${var_name} - REQUIRED (${desc})"
            ERRORS=$((ERRORS + 1))
        else
            echo -e "  [${YELLOW}OPTIONAL${NC}] ${var_name} (${desc})"
            WARNINGS=$((WARNINGS + 1))
        fi
    fi
}

check_var_exists "${ROOT_ENV}" "PORT" "false" "Express server port"
check_var_exists "${ROOT_ENV}" "MONGO_URL" "false" "MongoDB connection string"
check_var_exists "${ROOT_ENV}" "MONGO_DEV" "false" "MongoDB dev fallback"
check_var_exists "${ROOT_ENV}" "JWT_SECRET" "true" "JWT signing secret (min 32 chars)"
check_var_exists "${ROOT_ENV}" "SESSION_SECRET" "true" "Session cookie encryption secret"
check_var_exists "${ROOT_ENV}" "INTERNAL_API_SECRET" "true" "FastAPI <-> Express shared secret"
check_var_exists "${ROOT_ENV}" "AI_AGENT_URL" "true" "FastAPI Gateway URL"

echo ""
echo -e "${BLUE}--- Checking AI Agent Environment Variables ---${NC}"
check_var_exists "${AI_ENV}" "GOOGLE_API_KEY" "true" "Google Gemini API key"
check_var_exists "${AI_ENV}" "GEMINI_MODEL" "false" "Gemini model name"
check_var_exists "${AI_ENV}" "EMBEDDING_MODEL" "false" "Chroma embedding model"
check_var_exists "${AI_ENV}" "KIXORA_API_URL" "true" "Express BFF base URL"
check_var_exists "${AI_ENV}" "INTERNAL_API_SECRET" "true" "Internal authentication secret"
check_var_exists "${AI_ENV}" "USE_MCP_STDIO" "false" "FastMCP stdio mode"

echo ""
echo -e "${BLUE}--- Security Boundary Check ---${NC}"

# 3. Check that INTERNAL_API_SECRET matches in both files
if [[ -f "${ROOT_ENV}" && -f "${AI_ENV}" ]]; then
    SECRET_ROOT=$(grep -E "^[[:space:]]*INTERNAL_API_SECRET=" "${ROOT_ENV}" | tail -n 1 | cut -d '=' -f2- | tr -d '\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")
    SECRET_AI=$(grep -E "^[[:space:]]*INTERNAL_API_SECRET=" "${AI_ENV}" | tail -n 1 | cut -d '=' -f2- | tr -d '\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")

    if [[ -z "$SECRET_ROOT" || -z "$SECRET_AI" ]]; then
        echo -e "  [${RED}FAIL${NC}] INTERNAL_API_SECRET is empty in one or both files."
        ERRORS=$((ERRORS + 1))
    elif [[ "$SECRET_ROOT" == "$SECRET_AI" ]]; then
        echo -e "  [${GREEN}MATCHED${NC}] INTERNAL_API_SECRET matches between Express and FastAPI."
    else
        echo -e "  [${RED}MISMATCH${NC}] INTERNAL_API_SECRET in .env does not match ai-agent/.env!"
        ERRORS=$((ERRORS + 1))
    fi
fi

# 4. Summary
echo ""
echo -e "${BLUE}================================================================${NC}"
if [[ $ERRORS -eq 0 ]]; then
    echo -e "${GREEN}  VERIFICATION PASSED! System is ready for deployment.${NC}"
    if [[ $WARNINGS -gt 0 ]]; then
        echo -e "${YELLOW}  (${WARNINGS} optional variables were unset or default).${NC}"
    fi
    echo -e "${BLUE}================================================================${NC}"
    exit 0
else
    echo -e "${RED}  VERIFICATION FAILED with ${ERRORS} error(s). Please review above.${NC}"
    echo -e "${BLUE}================================================================${NC}"
    exit 1
fi
