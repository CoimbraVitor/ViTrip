import test from "node:test";
import assert from "node:assert/strict";
import { isReliableWikimediaPhoto } from "./wikimedia-photo-client";

test("isReliableWikimediaPhoto accepts exact landmark JPEG within 25km", () => {
  assert.equal(
    isReliableWikimediaPhoto({
      requestedName: "Teatro Solís",
      matchedTitle: "Teatro Solís",
      cityName: "Montevidéu",
      photoUrl:
        "https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/Teatro_Sol%C3%ADs_01.jpg/800px-Teatro_Sol%C3%ADs_01.jpg",
      articleCoords: { lat: -34.9078, lon: -56.2011 },
      expectedCoords: { lat: -34.9079, lng: -56.201 },
    }),
    true
  );
});

test("isReliableWikimediaPhoto rejects generic city article, SVG/logo, album cover, and far namesake", () => {
  // Generic city article for specific attraction
  assert.equal(
    isReliableWikimediaPhoto({
      requestedName: "Mercado del Puerto",
      matchedTitle: "Montevidéu",
      cityName: "Montevidéu",
      photoUrl:
        "https://upload.wikimedia.org/wikipedia/commons/5/59/PALACIO_LEGISLATIVO_01.JPG",
    }),
    false
  );

  // Album cover mismatch (like Bodega Bouza -> album cover)
  assert.equal(
    isReliableWikimediaPhoto({
      requestedName: "Bodega Bouza",
      matchedTitle: "Desire, I Want to Turn Into You",
      cityName: "Montevidéu",
      photoUrl:
        "https://upload.wikimedia.org/wikipedia/pt/5/57/Desire_capa.png",
    }),
    false
  );

  // SVG / Flag / Map file rejected
  assert.equal(
    isReliableWikimediaPhoto({
      requestedName: "Casapueblo",
      matchedTitle: "Casapueblo",
      photoUrl:
        "https://upload.wikimedia.org/wikipedia/commons/a/a1/Uruguay_location_map.svg",
    }),
    false
  );

  // Distant namesake (> 25 km away)
  assert.equal(
    isReliableWikimediaPhoto({
      requestedName: "Praça da Matriz",
      matchedTitle: "Praça da Matriz",
      photoUrl:
        "https://upload.wikimedia.org/wikipedia/commons/a/a1/Praca_Matriz.jpg",
      articleCoords: { lat: -30.033, lon: -51.23 },
      expectedCoords: { lat: -21.76, lng: -43.35 },
    }),
    false
  );
});
