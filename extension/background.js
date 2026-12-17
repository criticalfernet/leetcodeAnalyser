console.log("BACKGROUND SCRIPT LOADED");

const SESSION_SYNC_URL = "http://localhost:5000/api/session/sync-session";

async function syncSession() {
  try {
    const cookie = await browser.cookies.get({
      url: "https://leetcode.com",
      name: "LEETCODE_SESSION"
    });

    if (!cookie) {
      console.warn("LEETCODE_SESSION cookie not found");
      return false;
    }

    const response = await fetch(SESSION_SYNC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        session: cookie.value
      })
    });

    const data = await response.json();

    if (!response.ok|| data.success !== true) {
      throw new Error(`HTTP ${response.status}`);
    }

    console.log("SESSION SYNCED SUCCESSFULLY");
    return true;

  } catch (error) {
    console.error("SESSION SYNC FAILED:", error);
    return false;
  }
}

syncSession();

browser.webRequest.onCompleted.addListener(
  async (details) => {
    const url = new URL(details.url);
    const parts = url.pathname.split("/");

    if (parts[1] !== "problems" || parts[3] !== "submit") {
      return;
    }

    const slug = parts[2];
    console.log("SUBMISSION COMPLETED:", slug);

    await new Promise((resolve) => setTimeout(resolve, 3000));

    try {
      const response = await fetch(
        "http://localhost:5000/api/progress/extension",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            slug,
          }),
        }
      );

      const data = await response.json();

      console.log("SYNC RESULT:", data);
    } catch (error) {
      console.error("SYNC FAILED:", error);
    }
  },
  {
    urls: ["https://leetcode.com/problems/*/submit/"]
  }
);