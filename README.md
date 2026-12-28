# Video Maker

Plugin Claude pour générer, retoucher et prolonger des vidéos avec [OpenRouter](https://openrouter.ai). Il réunit un serveur MCP, qui lance les rendus et enregistre les fichiers, et le skill `video-artist`, qui apprend à Claude à cadrer la demande, choisir le modèle et écrire le prompt.

## Installation

Il faut Node 20 ou plus récent et une clé [OpenRouter](https://openrouter.ai/settings/keys), de préférence avec une limite de dépense.

Le plugin est distribué par [erom-marketplace](https://github.com/eRom/erom-marketplace). Dans Claude Code, ajoutez-la avec `/plugin marketplace add eRom/erom-marketplace`, puis installez `video-maker` depuis `/plugin`.

La clé est demandée à l'activation du plugin. Laissez le champ vide si la variable `OPENROUTER_API_KEY` est déjà définie.

Ensuite, demandez simplement : « anime cette photo », « une pub de 8 secondes pour ma boulangerie », « prolonge ce clip ».

## Outils

| Outil | Rôle | Facturé |
| --- | --- | --- |
| `generate_video` | Crée, retouche ou prolonge une vidéo | oui, à la seconde |
| `get_video_result` | Récupère une vidéo dont le rendu était encore en cours | non |
| `list_video_models` | Donne les réglages et les prix du moment, lus chez OpenRouter | non |

Les réglages impossibles sont refusés avant l'envoi, donc sans frais. Un rendu n'est jamais relancé tout seul.

Modèles : `meta/muse-video-2` (par défaut), `bytedance/seedance-2.6`, `bytedance/seedance-2.6-flash`, `alibaba/happywan`, `google/gemini-omni-1.2-flash`.

## Fichiers

- Les vidéos sont enregistrées dans `~/Movies/video-maker` sur Mac, `~/Videos/video-maker` ailleurs. La variable `VIDEO_OUTPUT_DIR` change ce dossier.
- Les images de départ peuvent être des fichiers locaux. Les vidéos et les sons doivent être des liens HTTPS publics : c'est une limite d'OpenRouter.
- Chaque vidéo revient avec un lien temporaire, à utiliser pour la retoucher ou la prolonger. Toute personne qui a ce lien peut télécharger la vidéo.

## Développement

```
npm install
npm test
```

`npm test` vérifie les types, reconstruit `plugin/server/video-maker.mjs` et lance les tests contre un faux OpenRouter local, sans clé et sans frais. Le fichier reconstruit fait partie du dépôt : c'est lui que le plugin exécute.

Seul le dossier `plugin/` est installé chez l'utilisateur. Pour essayer une modification sans passer par la marketplace : `claude --plugin-dir ./plugin`.
