const TOKEN_URL = "https://api.flipkart.net/oauth-service/oauth/token?grant_type=client_credentials&scope=Seller_Api";
let cachedToken = "";
let tokenExpiresAt = 0;

export function flipkartConfigured() {
  return Boolean(process.env.FLIPKART_APP_ID && process.env.FLIPKART_APP_SECRET);
}

export async function getFlipkartAccessToken() {
  const appId = process.env.FLIPKART_APP_ID;
  const appSecret = process.env.FLIPKART_APP_SECRET;
  if (!appId || !appSecret) {
    const error = new Error("Flipkart Developer Access credentials are not configured.");
    error.code = "FLIPKART_NOT_CONFIGURED";
    throw error;
  }

  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;

  const basic = Buffer.from(`${appId}:${appSecret}`).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      Accept: "application/json"
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    console.error("Flipkart OAuth failed:", response.status, data.error || data.error_description || "Unknown response");
    const error = new Error("Flipkart authentication failed. Check Developer Access credentials and API permissions.");
    error.code = "FLIPKART_AUTH_FAILED";
    error.status = response.status;
    throw error;
  }

  cachedToken = data.access_token;
  const expiresIn = Math.max(60, Number(data.expires_in) || 60 * 24 * 60 * 60);
  tokenExpiresAt = Date.now() + expiresIn * 1000;
  return cachedToken;
}

export function clearFlipkartTokenCache() {
  cachedToken = "";
  tokenExpiresAt = 0;
}
