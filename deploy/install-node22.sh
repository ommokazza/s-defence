#!/usr/bin/env bash
set -euo pipefail

# 시스템 기본 Node.js를 건드리지 않고, s-defence 전용 Node 22 LTS를 별도 디렉터리에 설치합니다.
NODE_VERSION="${NODE_VERSION:-v22.14.0}"
INSTALL_DIR="${INSTALL_DIR:-/opt/s-defence-node}"

ARCH_RAW="$(uname -m)"
case "$ARCH_RAW" in
  x86_64|amd64) ARCH="x64" ;;
  aarch64|arm64) ARCH="arm64" ;;
  *)
    echo "Unsupported architecture: $ARCH_RAW" >&2
    exit 1
    ;;
esac

TARBALL="node-${NODE_VERSION}-linux-${ARCH}.tar.xz"
URL="https://nodejs.org/dist/${NODE_VERSION}/${TARBALL}"

echo "[1/3] Downloading ${URL}..."
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
curl -fsSL "$URL" -o "${TMP_DIR}/${TARBALL}"

echo "[2/3] Installing to ${INSTALL_DIR}..."
sudo mkdir -p "$INSTALL_DIR"
sudo tar -xJf "${TMP_DIR}/${TARBALL}" -C "$INSTALL_DIR" --strip-components=1

echo "[3/3] Done! Installed Node version:"
"${INSTALL_DIR}/bin/node" -v
"${INSTALL_DIR}/bin/npm" -v
