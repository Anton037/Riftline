// Physical actor surfaces shared by rendering and impacts; color does not determine the material.
const ORGANIC = new Set([
  "bumbleBee",
  "hedgehog",
  "snapdragon",
  "acornLobber",
  "hiveBalloon",
  "blossomStag",
  "smallBug",
  "littlePod",
  "sporePod",
  "mushroomNest",
  "bogHopper",
  "mossHealer",
  "mossQueen",
  "wildBoar",
  "burrowMole",
  "frostSkater",
  "shieldGuard",
  "longshot",
  "cinderSlinger",
  "bombMaker",
  "blinkBlade",
  "starSpider",
]);
export function actorMaterial(type) {
  if (ORGANIC.has(type)) return "organic";
  if (
    type === "iceCrystal" ||
    type === "sandDragon" ||
    type === "crystalTower" ||
    type === "sandScarab" ||
    type === "sunLancer"
  )
    return "crystal";
  if (type === "starGhost" || type === "dartSprite" || type === "astralOrb") return "energy";
  if (type === "starHeart" || type === "emberKing" || type === "healingStone" || type === "watchTower") return "stone";
  return "armor";
}
