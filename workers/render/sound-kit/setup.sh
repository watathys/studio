#!/bin/sh
# Installs the two sound tools next to the worker, at the exact versions the kit was built with. Run once:
#   pnpm sound:tools
# earshot (MIT, Leon Lin) makes and listens to sounds; sfxwright (MIT, Mark Rogers) makes, cleans and checks them.
# The listening models (about 1.1 GB) download to ~/.cache/earshot.
set -eu
EARSHOT=7a7f7c5c70d4a763a1eca4b3666af7c77e313f97
SFXWRIGHT=e91e94ac9064cb897a70b5d68c4f0642b8f99244
PYTHON="${PYTHON:-python3.12}"

cd "$(dirname "$0")/.."
mkdir -p .sound-tools
cd .sound-tools
[ -x venv/bin/python ] || "$PYTHON" -m venv venv
venv/bin/pip install --quiet "earshot[listen] @ git+https://github.com/Leonxlnx/earshot@$EARSHOT"
[ -d sfxwright/.git ] || git clone --quiet https://github.com/m4bwav/sfxwright sfxwright
git -C sfxwright fetch --quiet origin
git -C sfxwright checkout --quiet "$SFXWRIGHT"
venv/bin/earshot doctor --fetch
