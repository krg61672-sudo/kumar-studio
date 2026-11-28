#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
command -v emcmake
command -v em++
mkdir -p build
if [ ! -d build/OpenSubdiv ]; then
 git clone --depth 1 --branch v3_6_0 https://github.com/PixarAnimationStudios/OpenSubdiv.git build/OpenSubdiv
fi
emcmake cmake -S build/OpenSubdiv -B build/osd -DCMAKE_BUILD_TYPE=Release -DNO_EXAMPLES=ON -DNO_TUTORIALS=ON -DNO_REGRESSION=ON -DNO_TESTS=ON -DNO_DOC=ON -DNO_OMP=ON -DNO_TBB=ON -DNO_CUDA=ON -DNO_OPENCL=ON -DNO_OPENGL=ON -DNO_METAL=ON -DNO_DX=ON -DNO_PTEX=ON -DNO_GLFW=ON
cmake --build build/osd --target osd_static_cpu -j2
lib=$(find build/osd -name 'libosdCPU.a' -print -quit)
test -n "$lib"
em++ bridge.cpp "$lib" -Ibuild/OpenSubdiv -std=c++17 -O3 --bind -sMODULARIZE=1 -sEXPORT_ES6=1 -sALLOW_MEMORY_GROWTH=1 -sENVIRONMENT=web,worker,node -o build/subdivision.mjs
