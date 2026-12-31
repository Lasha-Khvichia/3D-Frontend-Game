"""Where the finished files go. What is still being worked on stays in the folder the build runs in."""
import os

REPOSITORY = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
# A trial build writes somewhere else, and leaves the game's own files alone.
TRIAL = os.environ.get("VILLAGER_OUT")
MODELS = TRIAL or os.path.join(REPOSITORY, "public", "models")
JOINTS = os.path.join(TRIAL or os.path.join(REPOSITORY, "src", "world", "people", "body"), "joints.json")
