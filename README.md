# Forge · Suivi musculation

Web app de suivi d'entraînement : programme Push / Pull / Upper / Jambes, charges et records par exercice, poids de corps et séances cardio. Interface sombre et animée, pensée pour le téléphone.

## Fonctionnalités

- Connexion par e-mail et mot de passe.
- Accueil : prochaine séance de la rotation (Push → Pull → Upper), stats du mois, activité récente.
- Une page par séance : charge actuelle, record, évolution depuis la séance précédente, courbe de progression et historique (le plus récent à gauche).
- Confettis quand tu bats un record.
- Poids : courbe animée avec la moyenne des 7 dernières pesées.
- Cardio : durée, bloc modéré, fractionnés et ressenti.
- Export et import des données au format JSON.

## Deux modes de stockage

**Mode local (par défaut)** : le compte et les données restent dans le navigateur. Rien à configurer, mais les données ne sont pas partagées entre ton téléphone et ton ordinateur.

**Mode synchronisé (Supabase, gratuit)** : le compte et les données sont en ligne, accessibles depuis tous tes appareils.

1. Crée un projet sur [supabase.com](https://supabase.com).
2. Dans *SQL Editor*, exécute le contenu de `supabase/schema.sql`.
3. Dans *Project Settings > API*, copie l'URL du projet et la clé `anon public`.
4. Colle-les dans `config.js`.

La clé `anon` est faite pour être publique. Les règles de sécurité de la table limitent chaque utilisateur à ses propres données.

## Lancer en local

```bash
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000.

## Hébergement

Le site est statique (HTML, CSS, JavaScript) : il peut être publié avec GitHub Pages, depuis la branche `main`, à la racine du dépôt.
