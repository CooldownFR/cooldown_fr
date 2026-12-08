# 🎮 Cooldown.fr - Communauté unie par le jeu

Le hub vidéo et streaming officiel de **Cooldown.fr**, média associatif dédié à l'actualité vidéoludique, la pop-culture, les tests, guides et découvertes de jeux indépendants.

Ce projet centralise en temps réel les contenus de la chaîne **Twitch (`cooldown_tv`)** et de la chaîne **YouTube (`Cooldown`)** au sein d'une interface ultra-réactive et moderne, sans aucune base de données permanente et avec un coût d'hébergement nul.

![Tech Stack](https://img.shields.io/badge/Astro-5.4-BC52EE?style=flat-square&logo=astro)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat-square&logo=tailwind-css)
![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?style=flat-square&logo=vercel)
![Twitch](https://img.shields.io/badge/Twitch-cooldown__tv-9146FF?style=flat-square&logo=twitch)
![YouTube](https://img.shields.io/badge/YouTube-%40cooldownfr-FF0000?style=flat-square&logo=youtube)

---

## ✨ Fonctionnalités Clés

- ⚡ **Architecture Serverless On-Demand** : Fonctionne sur Vercel Serverless Functions. Aucun serveur dédié ni base de données payante 24/7.
- 🔒 **Sécurité Absolue des Clés API** : Les clés d'API (Google YouTube API Key, Twitch Client ID & Secret, Discord Bot Token) restent strictement confinées côté serveur. Aucun jeton n'est exposé au navigateur client.
- 🟣 **Intégration Twitch (`/api/twitch`)** :
  - Génération automatique de tokens d'accès temporaires via OAuth Client Credentials.
  - Récupération des **50 derniers Clips** (`/helix/clips`).
  - Récupération des **50 derniers Replays / VODs** (`/helix/videos`).
  - Récupération du **planning des streams** (`/helix/schedule`) avec gestion robuste du code HTTP 404 si le calendrier n'est pas encore renseigné.
  - Détection automatique du statut en direct : bandeau animé *EN DIRECT* et lien vers la chaîne Twitch.
- 🔴 **Intégration YouTube (`/api/youtube`)** :
  - Conversion automatique de l'ID de chaîne (`UC...` → `UU...`) pour cibler la playlist des vidéos publiées.
  - Récupération des **50 vidéos les plus récentes** via YouTube Data API v3 (clé transmise dans l'en-tête `X-goog-api-key`, jamais dans l'URL).
  - Métadonnées formatées : titre, identifiant vidéo, miniature haute résolution, date de publication, description.
- 📺 **Lecteurs Vidéo Interactifs** :
  - **YouTube** : Intégration en iframe 16:9 responsive standard HTML.
  - **Twitch** : Intégration du **SDK Twitch Embedded Player** pour les replays et le direct, avec détection dynamique du nom de domaine parent (`parent`) pour les clips.
- 🇫🇷 **Interface & Expérience Utilisateur** :
  - Thème sombre moderne aux couleurs de Cooldown, Twitch et YouTube avec effets glassmorphism.
  - Filtres instantanés par onglets : *YouTube*, *Replays Twitch*, *Clips* (un onglet sans contenu est masqué).
  - Instagram, TikTok, Facebook, Steam et X : liens vers les profils, ouverts dans un nouvel onglet (pas de récupération de contenu via API).
  - Section **Événements** (Discord) : les prochains événements planifiés du serveur, récupérés via l'API Discord (masquée si non configurée).
  - Widget Discord de la communauté dans la colonne latérale (iframe officielle Discord, sans clé).
  - Barre de recherche instantanée.
  - Pages *Conditions d'utilisation* (`/cgu`) et *Politique de confidentialité* (`/confidentialite`), accessibles depuis le pied de page.
  - Les endpoints `/api/*` renvoient une erreur 500 générique si les clés d'API ne sont pas renseignées dans `.env` (aucun contenu de démonstration).
  - Les réponses Twitch (60 s) et YouTube (5 min) sont mises en cache en mémoire par instance serverless ; les événements Discord gardent la dernière réponse valide pendant 1 h en cas d'erreur de l'API.

---

## 🏗️ Architecture & Flux de Données

```
Navigateur Client
      │
      ├── GET /                     ──> Astro SSR (Rendu unifié de la page)
      ├── GET /api/twitch           ──> Fonction Serverless (Twitch OAuth + Helix API)
      └── GET /api/youtube          ──> Fonction Serverless (YouTube Data API v3)
                                          │
                                          └── Secrets d'environnement (.env / Vercel Env)
                                              - TWITCH_CLIENT_ID
                                              - TWITCH_CLIENT_SECRET
                                              - TWITCH_BROADCASTER_ID
                                              - YOUTUBE_API_KEY
                                              - YOUTUBE_CHANNEL_ID
                                              - DISCORD_GUILD_ID     (optionnel)
                                              - DISCORD_BOT_TOKEN    (optionnel)
                                              - CONTENT_MAX_AGE_MONTHS (optionnel)
```

---

## 🚀 Démarrage Rapide (Développement Local)

### 1. Prérequis et installation des dépendances

- **Node.js 22** (version déclarée dans `engines` de `package.json`, celle utilisée par Vercel).

```bash
git clone https://github.com/your-username/cooldown_fr.git
cd cooldown_fr
npm install
```

### 2. Configuration des variables d'environnement

Copiez `.env.example` vers `.env` :

```bash
cp .env.example .env
```

Renseignez vos identifiants dans `.env` :

```ini
# Configuration Twitch (Console Développeur Twitch)
TWITCH_CLIENT_ID=votre_client_id_twitch
TWITCH_CLIENT_SECRET=votre_client_secret_twitch
TWITCH_BROADCASTER_ID=votre_broadcaster_id_numerique

# Configuration YouTube (Google Cloud Console)
YOUTUBE_API_KEY=votre_cle_api_youtube
YOUTUBE_CHANNEL_ID=UCxxxxxxxxxxxxxxxxxxxxxx

# Configuration Discord (optionnel : section masquée si absent)
DISCORD_GUILD_ID=votre_id_serveur_discord
DISCORD_BOT_TOKEN=votre_token_bot_discord

# Ancienneté max (en mois) des replays et clips affichés (défaut : 1)
CONTENT_MAX_AGE_MONTHS=1
```

> 💡 **Astuce :** Sans `.env`, les sections issues des API (YouTube, Twitch) restent vides : aucune donnée de démonstration n'est affichée.

### 3. Lancement du serveur local

```bash
npm run dev          # serveur de développement (http://localhost:4321)
npm run build        # vérifications TypeScript (astro check) puis build de production
npm run build:quick  # build de production sans vérifications
npm run preview      # prévisualise le build de production
```

Rendez-vous sur [http://localhost:4321](http://localhost:4321).

---

## 🔑 Obtenir les Identifiants d'API

### 1. Twitch
1. Rendez-vous sur la [Console Développeur Twitch](https://dev.twitch.tv/console/apps).
2. Cliquez sur **Enregistrer une application** :
   - Nom : `Cooldown Hub`
   - URL de redirection OAuth : `http://localhost:4321` (ou votre URL de prod)
   - Catégorie : `Intégration de site web`
3. Copiez le **Client ID** dans `TWITCH_CLIENT_ID`.
4. Cliquez sur **Nouveau secret** et copiez-le dans `TWITCH_CLIENT_SECRET`.
5. Trouvez l'**ID numérique** de la chaîne Twitch (ex. `cooldown_tv`) via un outil tel que [StreamWeasels Twitch ID Converter](https://www.streamweasels.com/tools/convert-twitch-username-to-user-id/).
6. Renseignez ce chiffre dans `TWITCH_BROADCASTER_ID`.

### 2. YouTube
1. Rendez-vous sur la [Google Cloud Console](https://console.cloud.google.com/).
2. Créez un projet et activez l'API **YouTube Data API v3** dans **API et services > Bibliothèque**.
3. Dans **Identifiants**, générez une nouvelle **Clé API** et collez-la dans `YOUTUBE_API_KEY`.
4. Récupérez l'identifiant de la chaîne YouTube (commençant par `UC`) depuis YouTube Studio (Personnalisation > Informations générales) ou l'URL de la chaîne, et collez-le dans `YOUTUBE_CHANNEL_ID`.

---

## 🚢 Déploiement sur Vercel (Hobby Tier Gratuit)

1. Poussez votre code sur GitHub.
2. Connectez-vous à [Vercel](https://vercel.com/) et cliquez sur **Add New Project**.
3. Importez le dépôt `cooldown_fr`.
4. Dans la section **Environment Variables**, ajoutez les variables définies dans `.env` :
   - **Obligatoires** : `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TWITCH_BROADCASTER_ID`, `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID`.
   - **Optionnelles** : `DISCORD_GUILD_ID` et `DISCORD_BOT_TOKEN` (section Événements), `CONTENT_MAX_AGE_MONTHS` (défaut : 1).
5. Cliquez sur **Deploy**. Vercel configure automatiquement les fonctions Serverless sans configuration supplémentaire.

---

## 📁 Structure du Projet

```
cooldown_fr/
├── .env.example                 # Modèle des variables d'environnement
├── AGENTS.md                    # Guide pour les agents IA (commandes, conventions, pièges)
├── astro.config.mjs             # Configuration Astro SSR & adaptateur Vercel
├── tailwind.config.mjs          # Thème Tailwind & charte graphique
├── tsconfig.json                # Typage TypeScript strict
├── package.json                 # Dépendances, scripts npm & version Node
├── README.md                    # Documentation complète du projet
├── public/                      # Fichiers statiques (favicon, icônes réseaux, images)
│
└── src/
    ├── components/
    │   ├── AboutSection.astro     # Section « À propos » de la communauté
    │   ├── EventsSection.astro    # Prochains événements Discord (masquée si non configurée)
    │   ├── Header.astro           # Barre de navigation, lien Cooldown.fr & liens sociaux
    │   ├── VideoCard.astro        # Carte vidéo 16:9 avec durée, vues et date
    │   ├── WebtvCard.astro        # Carte des replays et prochains créneaux
    │   ├── MediaFilterTabs.astro  # Onglets de tri dynamique & barre de recherche
    │   ├── MediaPlayerModal.astro # Lecteur modal interactif Twitch SDK & YouTube
    │   └── Footer.astro           # Pied de page avec liens communautaires & mentions légales
    │
    ├── layouts/
    │   └── Layout.astro           # Gabarit HTML global & script SDK Twitch
    │
    ├── middleware.ts              # En-têtes de sécurité (nosniff, X-Frame-Options, Referrer-Policy...)
    │
    ├── pages/
    │   ├── index.astro            # Page d'accueil avec rendu SSR
    │   ├── cgu.astro              # Conditions d'utilisation
    │   ├── confidentialite.astro  # Politique de confidentialité
    │   └── api/
    │       ├── twitch.ts          # Endpoint serverless Twitch OAuth + Helix
    │       └── youtube.ts         # Endpoint serverless YouTube Data API v3
    │
    ├── types/
    │   └── media.ts               # Définitions TypeScript
    │
    ├── utils/
    │   ├── discord.ts             # Événements planifiés Discord (retry, timeout, cache de secours)
    │   ├── env.ts                 # Lecture des variables d'environnement (import.meta.env puis process.env)
    │   ├── twitch.ts              # Logique d'authentification et requêtes Twitch
    │   ├── youtube.ts             # Logique de requête playlist YouTube
    │   └── formatters.ts          # Formatage des dates, durées et vues
    │
    └── styles/
        └── global.css             # Styles globaux & glassmorphism
```

---

## 📜 Licence

Projet sous licence MIT. Développé pour la communauté **Cooldown.fr**.
