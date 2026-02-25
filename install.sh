#!/usr/bin/env bash
# Install, update, or uninstall the opencode-litellm-sync plugin.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/mathiasnagler/opencode-litellm-sync/main/install.sh | bash
#   curl -fsSL ... | bash -s -- --uninstall

set -euo pipefail

REPO="mathiasnagler/opencode-litellm-sync"
BRANCH="main"
PLUGIN_DIR="sync-litellm"
INSTALL_DIR="$HOME/.config/opencode/plugin/sync-litellm"
RAW_BASE="https://raw.githubusercontent.com/$REPO/$BRANCH/$PLUGIN_DIR"
FILES=(index.ts types.ts classify.ts fetch.ts providers.ts)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

info()  { printf '\033[1;32m%s\033[0m\n' "$1"; }
warn()  { printf '\033[1;33m%s\033[0m\n' "$1"; }
error() { printf '\033[1;31mError: %s\033[0m\n' "$1" >&2; }

extract_version() {
  grep -oE '// @version [0-9]+\.[0-9]+\.[0-9]+' "$1" 2>/dev/null \
    | head -1 \
    | sed 's|// @version ||'
}

usage() {
  cat <<EOF
opencode-litellm-sync installer

Usage:
  install.sh              Install or update the plugin
  install.sh --uninstall  Remove the plugin
  install.sh --help       Show this help

Environment:
  Installs to $INSTALL_DIR
EOF
}

# ---------------------------------------------------------------------------
# Argument parsing
# ---------------------------------------------------------------------------

ACTION="install"
for arg in "$@"; do
  case "$arg" in
    --uninstall) ACTION="uninstall" ;;
    --help|-h)   usage; exit 0 ;;
    *)           error "Unknown argument: $arg"; usage; exit 1 ;;
  esac
done

# ---------------------------------------------------------------------------
# Uninstall
# ---------------------------------------------------------------------------

if [ "$ACTION" = "uninstall" ]; then
  if [ -d "$INSTALL_DIR" ]; then
    rm -rf "$INSTALL_DIR"
    info "Removed sync-litellm from $INSTALL_DIR"
  else
    warn "sync-litellm is not installed, nothing to remove."
  fi
  exit 0
fi

# ---------------------------------------------------------------------------
# Install / Update
# ---------------------------------------------------------------------------

if ! command -v curl &>/dev/null; then
  error "curl is required but not found. Please install curl and try again."
  exit 1
fi

TMPDIR_CLEANUP=""
cleanup() { [ -n "$TMPDIR_CLEANUP" ] && rm -rf "$TMPDIR_CLEANUP"; }
trap cleanup EXIT

TMPDIR_CLEANUP="$(mktemp -d)"
TMPDIR="$TMPDIR_CLEANUP"

# Download all plugin files to temp directory
download_failed=0
for file in "${FILES[@]}"; do
  if ! curl -fsSL "$RAW_BASE/$file" -o "$TMPDIR/$file" 2>/dev/null; then
    download_failed=1
    break
  fi
  # Verify non-empty
  if [ ! -s "$TMPDIR/$file" ]; then
    download_failed=1
    break
  fi
done

if [ "$download_failed" -eq 1 ]; then
  error "Failed to download plugin files from GitHub."
  error "Check your network connection and that the repository exists:"
  error "  https://github.com/$REPO"
  exit 1
fi

# Extract versions
NEW_VERSION="$(extract_version "$TMPDIR/index.ts")"
if [ -z "$NEW_VERSION" ]; then
  NEW_VERSION="unknown"
fi

if [ -f "$INSTALL_DIR/index.ts" ]; then
  OLD_VERSION="$(extract_version "$INSTALL_DIR/index.ts")"
  [ -z "$OLD_VERSION" ] && OLD_VERSION="unknown"

  if [ "$OLD_VERSION" = "$NEW_VERSION" ] && [ "$NEW_VERSION" != "unknown" ]; then
    info "sync-litellm is already up to date (v$NEW_VERSION)."
    exit 0
  fi

  info "Updating sync-litellm (v$OLD_VERSION -> v$NEW_VERSION)..."
else
  info "Installing sync-litellm v$NEW_VERSION..."
fi

# Create install directory and copy files
mkdir -p "$INSTALL_DIR"
for file in "${FILES[@]}"; do
  cp "$TMPDIR/$file" "$INSTALL_DIR/$file"
  chmod 644 "$INSTALL_DIR/$file"
done

info "Installed sync-litellm v$NEW_VERSION to $INSTALL_DIR"
echo ""
echo "Next steps:"
echo "  1. Set LITELLM_API_KEY in your environment"
echo "  2. Optionally set LITELLM_URL (default: http://localhost:4000)"
echo "  3. Restart OpenCode"
