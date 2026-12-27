# Images de l'accueil — sources et licences

Photos **Pexels** (licence Pexels : https://www.pexels.com/license/ — usage gratuit, y compris commercial,
modification autorisée, attribution non requise ; interdit : revendre la photo telle quelle, laisser croire à
l'approbation d'une personne ou d'une marque visible). Récupérées via le miroir Hugging Face
`ujin-song/pexels-image-60k` (révision `714c2603`), qui conserve l'identifiant Pexels de chaque photo. Page d'origine
**à revérifier à la main** avant la mise en ligne (le bac à sable de développement ne pouvait pas ouvrir pexels.com).

Détourages, fonds et variantes **calculés par notre modèle** (BiRefNet_lite, `scripts/build-showcase.mjs`), fonds
photo issus de `public/backgrounds/` (voir son SOURCES.md). Optimisées en WebP/AVIF, ≤ 150 Ko chacune.

| Fichiers | Photo d'origine | Pexels id | Page d'origine | Légende (miroir) |
|---|---|---|---|---|
| `examples/person.webp, person-thumb.*` | `tests/images/hair-157920.jpg` | 157920 | https://www.pexels.com/photo/157920/ | Elegant portrait of a woman with golden curly hair, showcasing beauty and confidence. |
| `examples/product.webp, product-thumb.*` | `tests/images/product-6346.jpg` | 6346 | https://www.pexels.com/photo/6346/ | Stylish Nike sneakers on a wooden floor, perfect for jogging and fitness activities. |
| `examples/animal.webp, animal-thumb.*` | `tests/images/fur-17767.jpg` | 17767 | https://www.pexels.com/photo/17767/ | Adorable close-up of a vocal tabby cat with bright eyes, surrounded by a blurred outdoor background. |
| `examples/car.webp, car-thumb.*` | `tests/images/car-7406.jpg` | 7406 | https://www.pexels.com/photo/7406/ | Close-up of a classic maroon beetle car in sunlight. Perfect for vintage car enthusiasts. |
| `showcase/demo-*.webp` | `tests/images/hair-53000.jpg` | 53000 | https://www.pexels.com/photo/53000/ | Elegant portrait of a young woman with long hair in a serene setting. |
| `showcase/people-*.webp` | `tests/images/hair-35537.jpg` | 35537 | https://www.pexels.com/photo/35537/ | Charming portrait of a young boy with curly hair and striking eyes. |
| `showcase/products-*.webp` | `tests/images/product-5670.jpg` | 5670 | https://www.pexels.com/photo/5670/ | Stylish black leather handbag resting on a rustic wooden rail in an outdoor setting. |
| `showcase/animals-*.webp` | `tests/images/fur-12162.jpg` | 12162 | https://www.pexels.com/photo/12162/ | Close-up of a cute sleeping puppy resting on a human hand. |
| `showcase/cars-*.webp` | `tests/images/car-4314.jpg` | 4314 | https://www.pexels.com/photo/4314/ | Red Car on Brown Pavement |
| `showcase/graphics-*.webp` | `tests/images/logo-109998.jpg` | 109998 | https://www.pexels.com/photo/109998/ | Brightly lit 'Open' neon sign against a dark background, creating a vibrant and inviting atmosphere. |

`examples/tools/{fr,en}/*.webp` : faits avec les outils du site par `scripts/tool-examples.mjs`. Photo : `car.webp` ci-dessus ; voiture et plaque « EX-000-PL » dessinées pour Cutova.
