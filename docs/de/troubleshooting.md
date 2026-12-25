# Fehlerbehebung

## Authentifizierungsfehler

### Anmeldeprobleme

**Fehlermeldung:**  
<span class="error-message">Error: Invalid identifier or password</span>

- Geben Sie im Tab **Bluesky** Ihren vollständigen Handle ein, etwa `alice.bsky.social` oder Ihre eigene Domain.
- Geben Sie im Tab **App Password** Ihren Handle oder Ihre E-Mail-Adresse und das erstellte [App Password](https://bsky.app/settings/app-passwords) ein. Das Passwort hat das Format `xxxx-xxxx-xxxx-xxxx` (19 Zeichen).

Prüfen Sie nach dem Einfügen, ob die Anmeldedaten zusätzliche Leerzeichen oder Zeichen enthalten.

Wenn die Fehlermeldung Sie zum Neuladen der Seite auffordert, schließen und öffnen Sie das Fenster der Erweiterung erneut. Versuchen Sie dann, sich wieder anzumelden. Wenn der Fehler weiterhin auftritt, starten Sie den Browser neu und versuchen Sie es erneut.

::: tip Nützliche Tipps
Verwechseln Sie das App Password nicht mit dem "password name", der in den Einstellungen angezeigt wird.
So erstellen Sie ein neues App Password:

1. [Gehen Sie zum Abschnitt App Passwords](https://bsky.app/settings/app-passwords)
2. Klicken Sie auf "Add App Password"
3. Klicken Sie auf "Create App Password"
4. Kopieren Sie das generierte 19-stellige Passwort
:::

Wenn Sie ein Anmeldeproblem melden, geben Sie nur den Namen und die Version Ihres Browsers sowie die Fehlermeldung ohne persönliche Angaben an. Geben Sie keine Passwörter, Bestätigungscodes oder E-Mail-Adressen weiter.

### Zwei-Faktor-Authentifizierung erforderlich

**Fehlermeldung:**  
<span class="error-message">Error: Two-factor authentication required</span>

Wenn die Erweiterung nach einem Bestätigungscode fragt, sehen Sie in Ihrem E-Mail-Postfach nach. Geben Sie den Code in der Erweiterung ein und versuchen Sie erneut, sich anzumelden. Lassen Sie die Zwei-Faktor-Authentifizierung aktiviert.

## Scan-Probleme

### Der Button "View Detected Users" funktioniert nicht

...

### Scan stoppt frühzeitig

...

### Keine Benutzer gefunden

...

**Lösung:**
1. Stellen Sie sicher, dass Sie korrekt angemeldet sind
2. Versuchen Sie erneut zu scannen - einige Benutzer werden möglicherweise beim ersten Durchlauf nicht erkannt
3. Überprüfen Sie, ob 𝕏-Benutzer ihre Bluesky-Konten in ihren Profilen verlinkt haben

## Andere Probleme

Wenn Sie unerwartete Fehler feststellen:

1. Laden Sie die Seite neu
2. Versuchen Sie die Operation erneut
3. Wenn das Problem weiterhin besteht, können Sie:
   - [Ein Problem erstellen](https://github.com/kawamataryo/sky-follower-bridge/issues) mit:
     - Der genauen Fehlermeldung
     - Was Sie zu tun versuchten
     - Ihrem Browsertyp und -version
     - Relevante Screenshots
   - Oder erwähnen Sie [@kawamataryo.bsky.social](https://bsky.app/profile/kawamataryo.bsky.social) auf Bluesky
