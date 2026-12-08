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
- 🔒 **Sécurité Absolue des Clés API** : Les clés d'API (Google YouTube API Key, Twitch Client ID & Secret) restent strictement confinées côté serveur dans les endpoints Astro (`/api/twitch` et `/api/youtube`). Aucun jeton n'est exposé au navigateur client.
- 🟣 **Intégration Twitch (`/api/twitch`)** :
  - Génération automatique de tokens d'accès temporaires via OAuth Client Credentials.
  - Récupération des **10 derniers Clips** (`/helix/clips`).
  - Récupération des **10 derniers Replays / VODs** (`/helix/videos`).
  - Récupération du **planning des streams** (`/helix/schedule`) avec gestion robuste du code HTTP 404 si le calendrier n'est pas encore renseigné.
  - Détection automatique du statut en direct : bandeau animé *EN DIRECT* et lien vers la chaîne Twitch.
- 🔴 **Intégration YouTube (`/api/youtube`)** :
  - Conversion automatique de l'ID de chaîne (`UC...` $\to$ `UU...`) pour cibler la playlist des vidéos publiées.
  - Récupération des **10 vidéos les plus récentes** via YouTube Data API v3.
  - Métadonnées formatées : titre, identifiant vidéo, miniature haute résolution, date de publication, description.
- 📺 **Lecteurs Vidéo Intéractifs** :
  - **YouTube** : Intégration en iframe 16:9 responsive standard HTML.
  - **Twitch** : Intégration du **SDK Twitch Embedded Player** pour les replays et le direct, avec détection dynamique du nom de domaine parent (`parent`) pour les clips.
- 🇫🇷 **Interface & Expérience Utilisateur** :
  - Thème sombre moderne aux couleurs de Cooldown, Twitch et YouTube avec effets glassmorphism.
  - Filtres instantanés par onglets : *YouTube*, *Instagram*, *TikTok*, *Replays Twitch*, *Clips* (un onglet sans contenu est masqué).
  - Instagram (Graph API) et TikTok (Video List API) : jusqu'à **50 vidéos** récupérées en direct, avec ouverture du post d'origine.
  - Barre de recherche instantanée.
  - Mode démo automatique si les clés d'API ne sont pas encore renseignées dans `.env`.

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
```

---

## 🚀 Démarrage Rapide (Développement Local)

### 1. Installation des dépendances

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

# Configuration Instagram (Graph API) et TikTok (optionnel : section masquée si absent)
INSTAGRAM_USER_ID=votre_id_compte_instagram_professionnel
INSTAGRAM_ACCESS_TOKEN=votre_token_instagram
TIKTOK_ACCESS_TOKEN=votre_token_tiktok

# Événements Discord (optionnel : section masquée si absent)
DISCORD_GUILD_ID=votre_id_serveur_discord
DISCORD_BOT_TOKEN=votre_token_bot_discord

# Ancienneté max (en mois) des replays, clips et posts affichés (défaut : 1)
CONTENT_MAX_AGE_MONTHS=1
```

> 💡 **Astuce :** Si vous lancez le projet sans `.env`, le site fonctionnera automatiquement en **Mode Aperçu** avec des données de démonstration typiques de Cooldown (Early Gamer, sessions multijoueur, dossiers tests).

### 3. Lancement du serveur local

```bash
npm run dev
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
4. Dans la section **Environment Variables**, ajoutez les 5 variables définies dans `.env`.
5. Cliquez sur **Deploy**. Vercel configure automatiquement les fonctions Serverless sans configuration supplémentaire.

---

## 📁 Structure du Projet

```
cooldown_fr/
├── .env.example                 # Modèle des variables d'environnement
├── astro.config.mjs             # Configuration Astro SSR & adaptateur Vercel
├── tailwind.config.mjs          # Thème Tailwind & charte graphique
├── tsconfig.json                # Typage TypeScript strict
├── package.json                 # Dépendances & scripts npm
├── README.md                    # Documentation complète du projet
│
└── src/
    ├── components/
    │   ├── Header.astro           # Barre de navigation, lien Cooldown.fr & statut direct
    │   ├── LiveBanner.astro       # Bandeau interactif en direct ou hors-ligne
    │   ├── VideoCard.astro        # Carte vidéo 16:9 avec durée, vues et date
    │   ├── ScheduleCard.astro     # Carte pour le calendrier des streams Twitch
    │   ├── MediaFilterTabs.astro  # Onglets de tri dynamique & barre de recherche
    │   ├── MediaPlayerModal.astro # Lecteur modal interactif Twitch SDK & YouTube
    │   └── Footer.astro           # Pied de page avec liens communautaires
    │
    ├── layouts/
    │   └── Layout.astro           # Gabarit HTML global & script SDK Twitch
    │
    ├── pages/
    │   ├── index.astro            # Page d'accueil avec rendu SSR
    │   └── api/
    │       ├── twitch.ts          # Endpoint serverless Twitch OAuth + Helix
    │       └── youtube.ts         # Endpoint serverless YouTube Data API v3
    │
    ├── types/
    │   └── media.ts               # Définitions TypeScript
    │
    ├── utils/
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
