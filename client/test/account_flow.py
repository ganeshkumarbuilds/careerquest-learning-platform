"""Run against a local CareerQuest frontend connected to a dedicated test database."""
import sys
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


def verify(page, origin):
    assert urlsplit(origin).hostname in {"localhost", "127.0.0.1"}
    email = f"{uuid4().hex}@example.test"
    password = "isolated-test-password"
    page.goto(origin + "/register")
    page.get_by_label("Full name").fill("Integration Learner")
    page.get_by_label("Email address").fill(email)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Choose career track").click()
    page.get_by_role("radio", name="Full Stack Dev").check()
    page.get_by_role("button", name="Create account").click()
    expect(page).to_have_url(origin + "/dashboard")
    page.reload()
    page.goto(origin + "/lectures")
    page.get_by_role("button", name="Mark as Watched").first.click()
    watched = page.get_by_role("button", name="Watched", exact=True).first
    expect(watched).to_be_disabled()
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url(origin + "/login")
    page.get_by_label("Email address").fill(email)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Sign in").click()
    expect(page).to_have_url(origin + "/dashboard")
    page.goto(origin + "/lectures")
    expect(watched).to_be_disabled()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        with playwright.chromium.launch(channel="msedge") as browser:
            verify(browser.new_page(), sys.argv[1].rstrip("/"))
