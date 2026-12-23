#!/usr/bin/env bash
# llama.cpp 의 llama-server 를 외부 라이브러리 없는 실행 파일 하나로 빌드해서
# src-tauri/binaries/llama-server-<타깃> 에 둔다. 설치 파일을 만들 때 앱 안에 함께 들어간다.
#
# 사용법: bash scripts/build-llama.sh [rust 타깃]   (생략하면 지금 컴퓨터 기준)
# 필요: git, cmake, C++ 컴파일러 (맥: xcode-select --install && brew install cmake)
set -euo pipefail

TAG="${LLAMA_TAG:-b13639}"
TRIPLE="${1:-$(rustc -vV | sed -n 's/^host: //p')}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/vendor/llama.cpp"
BUILD="$ROOT/vendor/llama-build-$TRIPLE"
OUT="$ROOT/src-tauri/binaries"
EXT=""
[[ "$TRIPLE" == *windows* ]] && EXT=".exe"

if [ ! -d "$SRC/.git" ]; then
  git clone --depth 1 --branch "$TAG" https://github.com/ggml-org/llama.cpp "$SRC"
fi

ARGS=(
  -DCMAKE_BUILD_TYPE=Release
  -DBUILD_SHARED_LIBS=OFF
  -DGGML_NATIVE=OFF
  -DLLAMA_OPENSSL=OFF
  -DLLAMA_USE_PREBUILT_UI=OFF
  -DLLAMA_BUILD_TESTS=OFF
  -DLLAMA_BUILD_EXAMPLES=OFF
  -DLLAMA_BUILD_APP=OFF
  -DLLAMA_BUILD_SERVER=ON
  -DLLAMA_BUILD_TOOLS=ON
)
case "$TRIPLE" in
  aarch64-apple-darwin)
    ARGS+=(-DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_OSX_DEPLOYMENT_TARGET=12.0) ;;
  x86_64-apple-darwin)
    # 인텔 맥은 Metal 이 불안정한 GPU 가 많아 CPU 로만 돌린다
    ARGS+=(-DCMAKE_OSX_ARCHITECTURES=x86_64 -DCMAKE_OSX_DEPLOYMENT_TARGET=12.0 -DGGML_METAL=OFF) ;;
  *windows*)
    # OpenMP·VC++ 런타임 DLL 없이 돌도록 정적으로
    ARGS+=(-DGGML_OPENMP=OFF -DCMAKE_POLICY_DEFAULT_CMP0091=NEW -DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded) ;;
esac

cmake -S "$SRC" -B "$BUILD" "${ARGS[@]}"
cmake --build "$BUILD" --config Release --target llama-server -j 4

BIN="$(find "$BUILD/bin" -type f -name "llama-server$EXT" | head -1)"
if [ -z "$BIN" ]; then
  echo "llama-server 를 찾지 못했어요" >&2
  exit 1
fi
mkdir -p "$OUT"
cp "$BIN" "$OUT/llama-server-$TRIPLE$EXT"
echo "완료: src-tauri/binaries/llama-server-$TRIPLE$EXT"
