# Guide de dépannage

## Erreurs d'authentification

### Problèmes de connexion

**Message d'erreur :**  
<span class="error-message">Error: Invalid identifier or password</span>

- Dans l'onglet **Bluesky**, saisissez votre handle complet, par exemple `alice.bsky.social` ou votre nom de domaine personnalisé.
- Dans l'onglet **App Password**, saisissez votre handle ou votre adresse e-mail, ainsi que l'[App Password](https://bsky.app/settings/app-passwords) généré. Le mot de passe est au format `xxxx-xxxx-xxxx-xxxx` (19 caractères).

Si vous avez collé vos données de connexion, vérifiez qu'elles ne contiennent pas d'espaces ni de caractères en trop.

Si le message d'erreur vous demande de recharger la page, fermez puis rouvrez la fenêtre de l'extension et réessayez de vous connecter. Si l'erreur persiste, redémarrez le navigateur et réessayez.

::: tip Conseils utiles
Ne confondez pas le App Password avec le "password name" affiché dans les paramètres.
Comment créer un nouveau App Password :

1. [Accédez à la section App Passwords](https://bsky.app/settings/app-passwords)
2. Cliquez sur "Add App Password"
3. Cliquez sur "Create App Password"
4. Copiez le mot de passe généré de 19 caractères
:::

Si vous signalez un problème de connexion, indiquez uniquement le nom et la version de votre navigateur et le message d'erreur sans données personnelles. Ne communiquez ni mot de passe, ni code de vérification, ni adresse e-mail.

---

### Authentification à deux facteurs requise

**Message d'erreur :**  
<span class="error-message">Error: Two-factor authentication required</span>

Si l'extension vous demande un code de vérification, consultez votre boîte e-mail. Saisissez le code dans l'extension et réessayez de vous connecter. Laissez l'authentification à deux facteurs activée.

## Erreurs de limite de taux

**Message d'erreur :**  
<span class="error-message">Error: Rate limit error</span>

**Solution :**
1. L'API de Bluesky a les limites suivantes ([documentation officielle](https://docs.bsky.app/docs/advanced-guides/rate-limits)) :
   - Jusqu'à 5 000 points par heure (environ 1 666 nouvelles actions)
   - Jusqu'à 35 000 points par jour
   - Points par action :
     - Création : 3 points
     - Mise à jour : 2 points
     - Suppression : 1 point
2. Si vous atteignez la limite, attendez que la limite se réinitialise
3. Cliquez sur le bouton "Restart" pour réessayer

::: warning
La version publiée sur Firefox rencontre fréquemment des erreurs de limite de taux. Si vous rencontrez une erreur, essayez sur Chrome.
:::

::: tip
La plupart des utilisateurs ne dépasseront pas ces limites lors d'une utilisation normale. Cependant, soyez prudent lorsque vous effectuez des actions en masse comme suivre de nombreux utilisateurs ou aimer de nombreux posts en peu de temps.
:::

## Erreurs de page

### Page invalide

**Message d'erreur :**  
<span class="error-message">Error: Invalid page. please open the 𝕏 following or blocking or list page.</span>

**Solution :**
Utilisez l'extension uniquement sur ces pages 𝕏 (Twitter) :
- Page de suivi ([x.com/following](https://x.com/following))
- Page de blocage ([x.com/settings/blocked/all](https://x.com/settings/blocked/all))
- Page des membres de la liste (`x.com/i/lists/<list_id>/members`)

ou vérifiez les permissions de votre extension sur la page des extensions.
Les permissions du site devraient être comme ci-dessous :

<img src="/images/site_permissions.png" alt="site permissions" width="500"/>

## Problèmes de scan

### Le bouton View Detected Users ne fonctionne pas

Pour une raison quelconque, le bouton View Detected Users peut ne pas fonctionner.

**Solution :**
1. Faites un clic droit sur l'icône de l'extension et sélectionnez "Options"
2. La page des résultats sera affichée

<img src="/images/click-option.png" alt="cliquer sur option" width="500"/>

### Le scan s'arrête trop tôt

Le scan s'arrête avant d'atteindre le bas de la page

**Solution :**
1. Cliquez sur "Resume Scanning" pour continuer
2. Le scan s'arrêtera automatiquement lorsqu'il atteindra le bas de la page
3. Vous pouvez cliquer sur "Stop Scanning and View Results" à tout moment

### Aucun utilisateur trouvé

Aucun utilisateur Bluesky détecté après le scan

**Solution :**
1. Assurez-vous que vous êtes correctement connecté
2. Essayez de scanner à nouveau - certains utilisateurs peuvent ne pas être détectés au premier passage
3. Vérifiez si les utilisateurs de 𝕏 ont lié leurs comptes Bluesky dans leurs profils

## Autres problèmes

Si vous rencontrez des erreurs inattendues :

1. Rechargez la page
2. Essayez à nouveau l'opération
3. Si le problème persiste, vous pouvez :
   - [Créer un problème](https://github.com/kawamataryo/sky-follower-bridge/issues) avec :
     - Le message d'erreur exact
     - Ce que vous essayiez de faire
     - Le type et la version de votre navigateur
     - Toutes captures d'écran pertinentes
   - Ou mentionner [@kawamataryo.bsky.social](https://bsky.app/profile/kawamataryo.bsky.social) sur Bluesky
