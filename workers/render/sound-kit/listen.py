"""Hears a list of sound files with earshot's listening model.

    python listen.py < [{"path": "x.wav", "text": "a door closing"}, ...]

Prints one JSON line per file: how well it fits its text (z; 3 or more is strong) and what it sounds most like.
One process for the whole list, because loading the model takes about 20 seconds.
"""
import json
import sys

from earshot import api

for item in json.load(sys.stdin):
    heard = api.match(item["path"], item["text"])
    result = {
        "path": item["path"],
        "z": heard["z"],
        "verdict": heard["verdict"],
        "like": [c["term"] for c in heard["closest_vocab"][:3]],
    }
    print(json.dumps(result), flush=True)
