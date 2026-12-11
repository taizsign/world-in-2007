# World in 2007

Un monde en 3D à visiter dans le navigateur, dans le style Frutiger Aero des ordinateurs de 2007 : verre, eau, ciel bleu, verdure et technologie propre. On entre par un aquarium, on visite une maison, une ville et un lac, et l'ordinateur du salon mène au site [raphael-jacquis.fr](https://raphael-jacquis.fr/).

## La visite

- **L'intro** : un aquarium lumineux. Un clic sur la bulle de savon (un poisson vit dedans) déclenche une avalanche d'animations, puis le nom apparaît en lettres de verre. Un clic sur le nom, et la caméra traverse l'aquarium jusqu'au salon.
- **Le salon** : blanc et brillant, avec murs-aquariums, bassin, sol miroir, suspensions en anneaux et un escalier en spirale.
- **L'étage** : un appartement futuriste de l'an 2000 (séjour ouvert, cuisine, chambre, bureau).
- **L'ordinateur** : un PC beige rétro sur un bureau blanc. Un clic dessus assoit la caméra devant l'écran ; l'icône Firefox ouvre un aperçu du site, un second clic y mène.
- **La ville** : derrière la porte vitrée, une petite ville futuriste (tours de verre bleu qui vrillent, cascade de bassins, canal en anneau, monorail, navettes volantes).
- **Le lac** : une eau turquoise qui reflète tout. Une jetée mène à une grande boule de verre posée sur l'eau, un jardin à l'intérieur ; autour, de plus petites boules, dont un salon d'eau qui se visite.

## Commandes

- **Regarder** : glisser sur l'écran, à la souris ou au doigt.
- **Se déplacer** : Z Q S D ou les flèches (les touches suivent leur place sur le clavier : W A S D en QWERTY). La molette pousse en avant ou en arrière ; sur écran tactile, le bouton **Avancer**.
- **Dans les pièces** : Espace pour sauter, C pour s'accroupir, Maj pour courir.
- **Dehors, on vole** : Espace pour monter, Maj pour descendre.
- **Cliquer** : sur l'ordinateur pour s'y asseoir, sur une boule du lac pour s'y rendre, sur les bulles et les aquariums pour les faire réagir. Échap quitte l'écran de l'ordinateur.
- **Boutons du bas** : Sortir (ou Rentrer), Ordinateur, Son.

## Graphismes

Trois niveaux, à choisir en haut à droite de l'écran d'entrée. Le choix est gardé pour la visite suivante.

- **Bas** : rendu direct, ombres simples, reflets plus petits, moins d'herbe. Pour les téléphones et les petites cartes graphiques.
- **Moyen** : le rendu « 2007 » complet (halo autour de ce qui brille, couleurs adoucies, grain), image lissée, ombres douces.
- **Haut** : en plus, occlusion ambiante, rayons de soleil, ombres dont le flou grandit avec la distance, image calculée plus grande que l'écran puis réduite.

Sans choix, un ordinateur démarre en Haut et descend tout seul s'il n'arrive pas à suivre ; un écran tactile démarre en Bas. Un niveau choisi n'est jamais baissé automatiquement. En WebGL 1, seul Bas est proposé.

## Lancer en local

Rien à installer ni à compiler : ce sont des fichiers statiques, et three.js vient d'un CDN. Il faut seulement les servir avec un petit serveur web, car une page ouverte directement depuis le disque (file://) ne peut pas passer les images de l'écran d'ordinateur à WebGL.

```sh
python -m http.server 8000
```

Puis ouvrir http://localhost:8000. Une connexion internet est nécessaire (three.js et les polices viennent de jsDelivr et Google Fonts). Pour le mettre en ligne, n'importe quel hébergement de fichiers statiques convient.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | la page, ses styles, l'interface en verre |
| `intro.js` | l'intro en 2D (aquarium, bulle, poissons, nom en verre), les sons, le choix des graphismes |
| `world.js` | le monde : rendu, ciel, relief, herbe, lac, ombres, effets d'image, déplacements, niveaux de graphismes |
| `house.js` | la maison : salon, étage, escalier, ordinateur et son écran |
| `city.js` | la ville, le lac et ses boules de verre |
| `img/` | les images de l'écran d'ordinateur (fond d'écran, icône Firefox, aperçu du site) |

## Technique

- [three.js](https://threejs.org/) r149, sans outil de build ni dépendance à installer.
- Aucun modèle 3D ni texture importés : formes, matières et motifs sont calculés en code et dans les shaders. Les trois images de `img/` ne servent qu'à l'écran de l'ordinateur.
- Les sons sont synthétisés à la volée (Web Audio), sans fichier audio.
- Les animations de l'intro se calment quand le système demande moins de mouvement (`prefers-reduced-motion`).
