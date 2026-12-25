# Troubleshooting Guide

## Authentication Errors

### Login Issues

**Error Message:**  
<span class="error-message">Error: Invalid identifier or password</span>

- On the **Bluesky** tab, enter your full handle, such as `alice.bsky.social` or your custom domain.
- On the **App Password** tab, enter your handle or email address and the generated [App Password](https://bsky.app/settings/app-passwords). The password format is `xxxx-xxxx-xxxx-xxxx` (19 characters).

Check for extra spaces or characters if you pasted your sign-in details.

If the error asks you to reload the page, close and reopen the extension popup and try signing in again. If the error persists, restart your browser and try again.

::: tip Helpful Tips
Use the generated password to sign in. The name you choose in settings is only a label.

1. [Open App Passwords](https://bsky.app/settings/app-passwords)
2. Click **Add App Password**.
3. Choose a name and click **Create App Password**.
4. Copy the generated 19-character password.
:::

If you report a sign-in problem, share your browser name, browser version, and the error message with personal details removed. Keep passwords, verification codes, and email addresses private.

--- 

### Two-Factor Authentication Required

**Error Message:**  
<span class="error-message">Error: Two-factor authentication required</span>

If the extension asks for a verification code, check your email. Enter the code in the extension and try signing in again. Keep two-factor authentication enabled.

## Rate Limit Errors

**Error Message:**  
<span class="error-message">Error: Rate limit error</span>

**Solution:**
1. Bluesky API has the following limits ([official documentation](https://docs.bsky.app/docs/advanced-guides/rate-limits)):
   - Up to 5,000 points per hour (approximately 1,666 new actions)
   - Up to 35,000 points per day
   - Points per action:
     - Create: 3 points
     - Update: 2 points
     - Delete: 1 point
2. If you hit the limit, wait until the limit resets
3. Click the "Restart" button to try again

::: warning
The version published on Firefox frequently encounters rate limit errors. If you encounter an error, please try it on Chrome.
:::

::: tip
Most users won't hit these limits during normal usage. However, be mindful when performing bulk actions like following many users or liking many posts in a short period.
:::




## Page Errors

### Invalid Page

**Error Message:**  
<span class="error-message">Error:  Invalid active page. Use the extension with a valid web page active.</span>

**Solution:**
Only use the extension on these 𝕏 (Twitter) pages:
- Following page ([x.com/following](https://x.com/following))
- Blocking page ([x.com/settings/blocked/all](https://x.com/settings/blocked/all))
- List members page (`x.com/i/lists/<list_id>/members`)

or check your extension permissions on extension page.
Site permissions should be like below:

<img src="/images/site_permissions.png" alt="site permissions" width="500"/>

## Scanning Issues

### View Detected Users button does not work

Due to some reason, the View Detected Users button may not work.

**Solution:**
1. Right-click the extension icon and select "Options"
2. The results page will be displayed

<img src="/images/click-option.png" alt="click option" width="500"/>

### Scan Stops Early

Scanning stops before reaching the bottom of the page

**Solution:**
1. Click "Resume Scanning" to continue
2. The scan will automatically stop when it reaches the bottom of the page
3. You can click "Stop Scanning and View Results" at any time

### No Users Found

No Bluesky users detected after scanning

**Solution:**
1. Make sure you're logged in correctly
2. Try scanning again - some users may not be detected on first pass
3. Check if the 𝕏 users have linked their Bluesky accounts in their profiles

## Other Issues

If you encounter any unexpected errors:

1. Reload the page
2. Try the operation again
3. If the problem persists, you can either:
   - [Create an issue](https://github.com/kawamataryo/sky-follower-bridge/issues) with:
     - The exact error message
     - What you were trying to do
     - Your browser type and version
     - Any relevant screenshots
   - Or mention [@kawamataryo.bsky.social](https://bsky.app/profile/kawamataryo.bsky.social) on Bluesky
