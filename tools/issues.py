"""Ties GitHub issues to releases. One milestone is open at a time: the next release."""
import json
import subprocess
import sys

REPO = "mdbinyameen/ilmshelf"


def api(path, method="GET", **fields):
    values = [part for key, value in fields.items() for part in ("-F", f"{key}={value}")]
    pages = ["--paginate"] if method == "GET" else []
    answer = subprocess.run(["gh", "api", "-X", method, *pages, f"repos/{REPO}/{path}", *values],
                            check=True, capture_output=True, text=True).stdout
    return json.loads(answer)


def after(version):
    *start, last = version.split(".")
    return ".".join([*start, str(int(last) + 1)])


def open_milestones(api):
    return api("milestones?state=open&sort=created")


def fixed(number, api=api):
    """Puts a finished issue in the next release."""
    for milestone in open_milestones(api)[:1]:
        api(f"issues/{number}", "PATCH", milestone=milestone["number"])


def released(version, api=api):
    """Tells each finished issue which release has it, and moves the unfinished ones to the next."""
    milestones = open_milestones(api)
    following = next((each for each in milestones if each["title"] == after(version)), None) \
        or api("milestones", "POST", title=after(version))
    milestone = next((each for each in milestones if each["number"] != following["number"]), None)
    if not milestone:
        return
    for issue in api(f"issues?state=all&per_page=100&milestone={milestone['number']}"):
        if issue["state"] == "open":
            api(f"issues/{issue['number']}", "PATCH", milestone=following["number"])
        elif issue.get("state_reason") == "completed" and "pull_request" not in issue:
            api(f"issues/{issue['number']}/comments", "POST",
                body=f"This is in IlmShelf {version}: https://github.com/{REPO}/releases/tag/v{version}")
    # Closed last, so a run that stopped half way can be repeated.
    api(f"milestones/{milestone['number']}", "PATCH", title=version, state="closed")


if __name__ == "__main__":
    fixed(int(sys.argv[1]))
