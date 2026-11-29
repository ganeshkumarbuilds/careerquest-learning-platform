"""Run against a local Vite dev server: python test/browser_regressions.py http://localhost:5173

Requires Python Playwright and Edge. Every API response is supplied by this test.
"""
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def verify_public_home(page, origin):
    page.goto(origin)
    expect(page.get_by_role("heading", level=1)).to_contain_text("Find your path")
    page.get_by_role("button", name="DevOps Engineer").click()
    expect(page.get_by_role("heading", name="Linux & Networking")).to_be_visible()
    page.get_by_role("link", name="Choose this track").click()
    page.get_by_label("Full name").fill("Preview Learner")
    page.get_by_label("Email address").fill("preview@example.test")
    page.get_by_label("Password").fill("preview-only")
    page.get_by_role("button", name="Choose career track").click()
    expect(page.get_by_role("radio", name="DevOps Engineer")).to_be_checked()
    page.set_viewport_size({"width": 320, "height": 720})
    page.goto(origin)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("link", name="Sign in").click()
    expect(page).to_have_url(origin + "/login")
    page.set_viewport_size({"width": 1280, "height": 800})


def verify(page, origin):
    assert urlsplit(origin).hostname in {"localhost", "127.0.0.1"}
    career = "AI/ML Engineer"
    tasks = ["First task", "Second task"]
    profile = {"career": career, "level": 1, "xp": 0, "completedTasks": []}
    posts = []
    console_errors = []
    catalog = json.loads((Path(__file__).resolve().parents[1] / "src/data/roadmap.json").read_text(encoding="utf8"))
    video = catalog[career][0]["resources"][0]
    stale_video = {"title": video["title"], "url": "https://example.test/retired", "channel": "Previous publisher"}

    def respond(route):
        path = urlsplit(route.request.url).path
        status = 200
        if path.endswith("/xp/dashboard"):
            data = profile
        elif "/roadmaps/" in path:
            data = {
                "levels": [{"title": "Foundations", "level": 1, "xp": 0, "tasks": tasks, "resources": [stale_video]}],
                "roadmap": {"career": career, "topics": [{"title": video["title"], "lectureUrl": stale_video["url"]}]},
            }
        elif path.endswith("/xp/complete-task"):
            key = route.request.post_data_json["taskKey"]
            posts.append(key)
            if key in profile["completedTasks"]:
                status, data = 400, {"msg": "Task already completed"}
            else:
                profile["completedTasks"].append(key)
                profile["xp"] += 80
                data = {**profile, "earned": 80}
        elif path.endswith("/jobs"):
            data = [{"_id": "1", "title": "Test listing"}]
        elif path.endswith("/internships") or path.endswith("/auth/leaderboard"):
            data = []
        elif path.endswith("/missions/activity"):
            status, data = 503, {"msg": "Unavailable"}
        else:
            raise AssertionError(path)
        route.fulfill(status=status, content_type="application/json", body=json.dumps(data))

    page.route("**/api/**", respond)
    page.add_init_script("localStorage.setItem('token','test'); localStorage.setItem('user','{')")
    page.on("console", lambda message: console_errors.append(message) if message.type == "error" else None)
    page.goto(origin + "/roadmap")
    page.get_by_text("Foundations", exact=True).click()
    expect(page.locator("a").filter(has_text=video["channel"])).to_have_attribute("href", video["url"])
    first = page.get_by_role("button", name="First task")
    first.evaluate("(button) => { button.click(); button.click(); }")
    expect(first).to_be_disabled()
    expect(page.get_by_text("80 / 400 XP")).to_be_visible()
    assert posts == ["level-0-task-0"]

    # Simulate another tab earning the second task after this page loaded.
    profile["completedTasks"].append("level-0-task-1")
    profile["xp"] += 80
    second = page.get_by_role("button", name="Second task")
    second.click()
    expect(page.get_by_text("160 / 400 XP")).to_be_visible()
    expect(second).to_be_disabled()
    assert posts == ["level-0-task-0", "level-0-task-1"]
    page.goto(origin + "/lectures")
    expect(page.get_by_role("link", name="Watch Lecture")).to_have_attribute("href", video["url"])
    page.goto(origin + "/resume")
    expect(page.get_by_text("Upload Your Resume", exact=True)).to_be_visible()
    page.goto(origin + "/jobs")
    expect(page.get_by_text("Test listing", exact=True)).to_be_visible()
    expect(page.get_by_role("alert")).to_contain_text("daily activity")
    page.goto(origin + "/internships")
    expect(page.get_by_text("No internships available for your career.")).to_be_visible()
    page.goto(origin + "/leaderboard")
    expect(page.get_by_text("No leaderboard data available.")).to_be_visible()
    page.set_viewport_size({"width": 390, "height": 844})
    for route in ("dashboard", "internships", "ai-quiz"):
        page.goto(origin + "/" + route, wait_until="networkidle")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), route
    other = page.context.new_page()
    other.goto(origin + "/login")
    other.evaluate("localStorage.removeItem('token')")
    expect(page).to_have_url(origin + "/login")
    other.close()
    # Chromium reports the deliberately injected HTTP errors with plain strings.
    assert all(arg.json_value() is None or isinstance(arg.json_value(), str)
               for message in console_errors for arg in message.args)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        with playwright.chromium.launch(channel="msedge") as browser:
            with browser.new_context() as context:
                page = context.new_page()
                origin = sys.argv[1].rstrip("/")
                verify_public_home(page, origin)
                verify(page, origin)
